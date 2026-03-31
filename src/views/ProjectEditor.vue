<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { 
  Upload, 
  FileText, 
  Plus, 
  Trash2, 
  ChevronDown, 
  Download, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  FileUp,
  BookOpen,
  Layout,
  FileEdit,
  Sparkles,
  ArrowLeft,
  ShieldCheck,
  Zap
} from 'lucide-vue-next';
import { GoogleGenAI, Type } from "@google/genai";
import VueMarkdown from 'vue-markdown-render';
import { cn } from '../lib/utils';
import { useProjectStore } from '../stores/project';
import { db } from '../firebase';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';

const route = useRoute();
const router = useRouter();
const projectStore = useProjectStore();

// --- Types ---
type FileType = '招标文件' | '工程量清单' | '可研报告' | '图纸文字说明' | '单独评分表' | '单独招标需求' | '投标产品资料' | '历史参考方案';

interface BiddingFile {
  id: string;
  name: string;
  type: FileType;
  size: number;
}

interface OutlineItem {
  id: string;
  title: string;
  level: 1 | 2;
  children?: OutlineItem[];
  isAiGenerated?: boolean;
}

interface SectionContent {
  id: string;
  title: string;
  content: string;
  isAiGenerated: boolean;
}

// --- Constants ---
const FILE_TYPES: FileType[] = [
  '招标文件',
  '工程量清单',
  '可研报告',
  '图纸文字说明',
  '单独评分表',
  '单独招标需求',
  '投标产品资料',
  '历史参考方案'
];

const steps = [
  { id: 1, name: '上传文件', icon: FileUp },
  { id: 2, name: '生成纲要', icon: Layout },
  { id: 3, name: '生成正文', icon: FileEdit },
];

// --- State ---
const projectId = ref<string | null>(route.params.id === 'new' ? null : route.params.id as string);
const step = ref(1);
const projectName = ref('');
const projectTeam = ref<string[]>([]);
const files = ref<BiddingFile[]>([]);
const description = ref('');
const outline = ref<OutlineItem[]>([]);
const contents = ref<SectionContent[]>([]);
const isLoading = ref(false);
const error = ref<string | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const showEditInfoModal = ref(false);
const showClausesSidebar = ref(false);

const clauses = computed(() => projectStore.clauses);

onMounted(async () => {
  if (projectId.value) {
    isLoading.value = true;
    await projectStore.fetchProjectById(projectId.value);
    if (projectStore.currentProject) {
      projectName.value = projectStore.currentProject.name;
      projectTeam.value = projectStore.currentProject.team || [];
      const status = projectStore.currentProject.status;
      if (status === 'outlining') step.value = 2;
      else if (status === 'writing') step.value = 3;
      
      // Load saved data
      const data = projectStore.currentProject as any;
      if (data.outline) outline.value = data.outline;
      if (data.contents) contents.value = data.contents;
      if (data.files) files.value = data.files;
      if (data.description) description.value = data.description;
    }
    isLoading.value = false;
  }
});

// --- Handlers ---

const updateProjectInfo = async () => {
  if (!projectId.value || !projectName.value) return;
  await projectStore.updateProject(projectId.value, {
    name: projectName.value,
    team: projectTeam.value
  });
  showEditInfoModal.value = false;
};

const analyzeClauses = async () => {
  const biddingDoc = files.value[0];
  if (!biddingDoc) {
    error.value = '请上传招标文件';
    return;
  }

  isLoading.value = true;
  error.value = null;

  try {
    // 1. Create project if new (needed for saving clauses)
    if (!projectId.value) {
      const id = await projectStore.createProject({
        name: projectName.value || biddingDoc.name.replace(/\.[^/.]+$/, ""),
        status: 'parsing',
        progress: 10,
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        files: files.value,
        description: description.value
      });
      projectId.value = id as string;
      router.replace(`/editor/${id}`);
    }

    // 2. Perform AI Analysis
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
    const prompt = `
      你是一个专业的投标合规专家。请解析以下招标文件，提取出：
      1. 废标项 (必须满足的硬性要求，通常带有“禁止”、“拒绝”、“废标”等字样)
      2. 技术评分项 (涉及技术方案、参数、性能的评分点)
      3. 加*项 (招标文件中标注星号的关键响应项)
      
      招标文件: ${biddingDoc.name}
      
      请以JSON格式返回。
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, enum: ['废标项', '技术评分项', '加*项'] },
              content: { type: Type.STRING },
              requirement: { type: Type.STRING }
            },
            required: ["type", "content"]
          }
        }
      }
    });

    const data = JSON.parse(response.text);
    await projectStore.saveClauses(projectId.value!, data);
    
    // 3. Proceed to generate outline
    await generateOutline();
  } catch (err) {
    console.error(err);
    error.value = '解析失败，请重试';
  } finally {
    isLoading.value = false;
  }
};

const handleFileUpload = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const uploadedFiles = target.files;
  if (!uploadedFiles) return;

  // Only allow one file
  const file = uploadedFiles[0];
  const newFile: BiddingFile = {
    id: Math.random().toString(36).substr(2, 9),
    name: file.name,
    type: '招标文件',
    size: file.size,
  };

  files.value = [newFile];
  if (fileInputRef.value) fileInputRef.value.value = '';
};

const removeFile = (id: string) => {
  files.value = files.value.filter(f => f.id !== id);
};

const updateFileType = (id: string, type: FileType) => {
  files.value = files.value.map(f => f.id === id ? { ...f, type } : f);
};

const addChapter = () => {
  outline.value.push({
    id: Math.random().toString(36).substr(2, 9),
    title: `第${outline.value.length + 1}章 新章节`,
    level: 1,
    children: [],
    isAiGenerated: false
  });
};

const addSubChapter = (chapterId: string) => {
  const chapter = outline.value.find(c => c.id === chapterId);
  if (chapter) {
    if (!chapter.children) chapter.children = [];
    chapter.children.push({
      id: Math.random().toString(36).substr(2, 9),
      title: `${outline.value.indexOf(chapter) + 1}.${chapter.children.length + 1} 新子章节`,
      level: 2,
      isAiGenerated: false
    });
  }
};

const removeChapter = (id: string) => {
  outline.value = outline.value.filter(c => c.id !== id);
};

const removeSubChapter = (chapterId: string, subId: string) => {
  const chapter = outline.value.find(c => c.id === chapterId);
  if (chapter && chapter.children) {
    chapter.children = chapter.children.filter(s => s.id !== subId);
  }
};

const generateOutline = async () => {
  isLoading.value = true;
  error.value = null;

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
    const prompt = `
      你是一个专业的投标专家。根据以下招标文件信息和参考资料，生成一个两层级的投标技术方案大纲。
      
      招标文件: ${files.value.find(f => f.type === '招标文件')?.name}
      参考资料: ${files.value.filter(f => f.type !== '招标文件').map(f => f.name).join(', ')}
      用户描述: ${description.value}
      
      请以JSON格式返回，结构如下：
      [
        { "title": "第一章 XXX", "level": 1, "children": [{ "title": "1.1 XXX", "level": 2 }] }
      ]
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              level: { type: Type.INTEGER },
              children: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    level: { type: Type.INTEGER }
                  }
                }
              }
            },
            required: ["title", "level"]
          }
        }
      }
    });

    const data = JSON.parse(response.text);
    const generatedOutline = data.map((item: any) => ({
      ...item,
      id: Math.random().toString(36).substr(2, 9),
      isAiGenerated: true,
      children: item.children?.map((child: any) => ({
        ...child,
        id: Math.random().toString(36).substr(2, 9),
        isAiGenerated: true
      }))
    }));
    
    outline.value = generatedOutline;
    await projectStore.updateProject(projectId.value!, { 
      status: 'outlining', 
      progress: 50,
      outline: generatedOutline 
    });
    step.value = 2;
  } catch (err) {
    console.error(err);
    error.value = '生成大纲失败，请重试';
  } finally {
    isLoading.value = false;
  }
};

const generateFullContent = async () => {
  isLoading.value = true;
  error.value = null;

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });
    const prompt = `
      你是一个专业的投标专家。根据以下大纲，为每个章节生成详细的投标正文内容。
      大纲: ${JSON.stringify(outline.value)}
      参考资料: ${files.value.map(f => f.name).join(', ')}
      
      请以JSON格式返回，结构如下：
      [
        { "id": "大纲中的ID", "title": "章节标题", "content": "详细的Markdown格式内容", "isAiGenerated": true }
      ]
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              title: { type: Type.STRING },
              content: { type: Type.STRING },
              isAiGenerated: { type: Type.BOOLEAN }
            },
            required: ["title", "content", "isAiGenerated"]
          }
        }
      }
    });

    const data = JSON.parse(response.text);
    contents.value = data;
    await projectStore.updateProject(projectId.value!, { 
      status: 'writing', 
      progress: 90,
      contents: data,
      outline: outline.value // Save current outline state too
    });
    step.value = 3;
  } catch (err) {
    console.error(err);
    error.value = '生成正文失败，请重试';
  } finally {
    isLoading.value = false;
  }
};

const exportToHtml = () => {
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>投标技术方案</title>
      <style>
        body { font-family: sans-serif; line-height: 1.6; max-width: 800px; margin: 40px auto; padding: 20px; }
        h1 { color: #333; border-bottom: 2px solid #eee; padding-bottom: 10px; }
        h2 { color: #444; margin-top: 30px; }
        .ai-tag { font-size: 12px; color: #6366f1; background: #eef2ff; padding: 2px 8px; border-radius: 4px; margin-left: 10px; }
        .content { margin-bottom: 40px; }
      </style>
    </head>
    <body>
      <h1>投标技术方案</h1>
      ${contents.value.map(section => `
        <div class="content">
          <h2>${section.title} ${section.isAiGenerated ? '<span class="ai-tag">AI生成</span>' : ''}</h2>
          <div>${section.content}</div>
        </div>
      `).join('')}
    </body>
    </html>
  `;

  const blob = new Blob([htmlContent], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '投标技术方案.html';
  a.click();
  URL.revokeObjectURL(url);
};
</script>

<template>
  <div class="p-8">
    <div class="max-w-6xl mx-auto">
      <!-- Header -->
      <div class="flex items-center justify-between mb-8">
        <button 
          @click="router.push('/')"
          class="flex items-center gap-2 text-gray-500 hover:text-indigo-600 transition-colors font-medium"
        >
          <ArrowLeft :size="18" />
          返回仪表盘
        </button>
        <div class="flex items-center gap-6">
          <button 
            v-if="step > 1"
            @click="showClausesSidebar = !showClausesSidebar"
            class="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold hover:bg-indigo-100 transition-all border border-indigo-100"
          >
            <ShieldCheck :size="16" />
            招标文件要点
          </button>
          <div 
            @click="showEditInfoModal = true"
            class="flex flex-col items-end cursor-pointer group"
          >
            <h2 class="text-lg font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">{{ projectName }}</h2>
            <p class="text-xs text-gray-400 font-medium">点击编辑项目信息</p>
          </div>
          <div class="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
            <Sparkles class="text-white" :size="24" />
          </div>
        </div>
      </div>

      <!-- Edit Info Modal -->
      <div v-if="showEditInfoModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div class="bg-white rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl">
          <h3 class="text-xl font-bold text-gray-900 mb-6">编辑项目信息</h3>
          <div class="space-y-4">
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">项目名称 <span class="text-red-500">*</span></label>
              <input v-model="projectName" type="text" class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">团队成员 (用逗号分隔)</label>
              <input 
                :value="projectTeam.join(', ')" 
                @input="(e) => projectTeam = (e.target as HTMLInputElement).value.split(',').map(s => s.trim())"
                type="text" 
                class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" 
              />
            </div>
          </div>
          <div class="flex gap-4 mt-8">
            <button @click="showEditInfoModal = false" class="flex-1 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all">取消</button>
            <button @click="updateProjectInfo" class="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all">保存</button>
          </div>
        </div>
      </div>

      <!-- Step Indicator -->
      <div class="flex items-center justify-center space-x-4 mb-8">
        <template v-for="(s, index) in steps" :key="s.id">
          <div class="flex flex-col items-center">
            <div :class="cn(
              'w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300',
              step >= s.id 
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200' 
                : 'bg-white border-gray-200 text-gray-400'
            )">
              <component :is="s.icon" :size="20" />
            </div>
            <span :class="cn(
              'text-xs mt-2 font-medium',
              step >= s.id ? 'text-indigo-600' : 'text-gray-400'
            )">
              {{ s.name }}
            </span>
          </div>
          <div v-if="index < steps.length - 1" :class="cn(
            'w-16 h-0.5 -mt-6 transition-all duration-300',
            step > steps[index+1].id ? 'bg-indigo-600' : 'bg-gray-200'
          )" />
        </template>
      </div>

      <!-- Error Message -->
      <Transition
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="transform -translate-y-2 opacity-0"
        enter-to-class="transform translate-y-0 opacity-100"
      >
        <div v-if="error" class="max-w-4xl mx-auto mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm">
          <AlertCircle :size="18" />
          {{ error }}
        </div>
      </Transition>

      <!-- Step 1: Upload -->
      <div v-if="step === 1" class="max-w-4xl mx-auto">
        <div class="bg-white rounded-3xl shadow-xl border border-indigo-50 p-8">
          <div class="text-center mb-8">
            <h2 class="text-2xl font-bold text-gray-900">完整技术方案生成</h2>
            <p class="text-gray-500 mt-2">自动解析招标文件，生成准确响应评分要求、图文并茂、自动排版的专业标书文档</p>
          </div>

          <div class="space-y-4 mb-8">
            <div v-for="file in files" :key="file.id" class="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl border border-gray-100 group">
              <div class="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-50">
                <FileText :size="20" />
              </div>
              
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-bold text-gray-900 truncate">{{ file.name }}</span>
                  <span class="px-2 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] font-bold rounded uppercase">招标文件</span>
                </div>
                <p class="text-[10px] text-gray-400 mt-1">AI用途说明：包含项目背景、需求和评分点；AI据此规划内容大纲</p>
              </div>

              <button 
                @click="removeFile(file.id)"
                class="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
              >
                <Trash2 :size="18" />
              </button>
            </div>

            <div v-if="files.length === 0"
              @click="fileInputRef?.click()"
              class="border-2 border-dashed border-gray-200 rounded-3xl p-12 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/30 transition-all group"
            >
              <div class="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <Upload class="text-indigo-600" :size="32" />
              </div>
              <p class="text-gray-600 font-bold">点击或拖拽上传招标文件</p>
              <p class="text-gray-400 text-xs mt-1">仅支持上传一个招标文件 (PDF, DOCX)</p>
            </div>
          </div>

          <div class="mb-8">
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">补充描述 (可选)</label>
            <textarea 
              v-model="description"
              placeholder="输入一段话描述项目背景或特殊要求..."
              class="w-full h-32 p-4 bg-gray-50 border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none text-sm"
            />
          </div>

          <div class="flex items-center justify-end">
            <button 
              @click="analyzeClauses"
              :disabled="isLoading || files.length === 0"
              class="px-10 py-4 bg-indigo-600 text-white rounded-2xl text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-200 flex items-center gap-2"
            >
              <Loader2 v-if="isLoading" :size="18" class="animate-spin" />
              <Zap v-else :size="18" />
              开始解析并生成大纲
            </button>
          </div>
          <input 
            type="file" 
            ref="fileInputRef" 
            @change="handleFileUpload" 
            multiple 
            class="hidden" 
          />
        </div>
      </div>

      <!-- Step 2: Outline -->
      <div v-if="step === 2" class="max-w-4xl mx-auto">
        <div class="bg-white rounded-3xl shadow-xl border border-indigo-50 p-8">
          <div class="flex items-center justify-between mb-8">
            <div>
              <h2 class="text-2xl font-bold text-gray-900">生成和调整纲要</h2>
              <p class="text-gray-500 mt-1">AI 已根据招标文件为您规划了以下大纲，您可以自由调整</p>
            </div>
            <div class="flex gap-3">
              <button 
                @click="step = 1"
                class="px-4 py-2 text-gray-500 hover:text-gray-700 font-medium"
              >
                返回重传
              </button>
              <button 
                @click="generateFullContent"
                :disabled="isLoading"
                class="px-8 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 flex items-center gap-2"
              >
                <Loader2 v-if="isLoading" :size="18" class="animate-spin" />
                <CheckCircle2 v-else :size="18" />
                确认并生成正文
              </button>
            </div>
          </div>

          <div class="space-y-4 max-h-[60vh] overflow-y-auto pr-4 custom-scrollbar">
            <div v-for="(chapter, idx) in outline" :key="chapter.id" class="space-y-2">
              <div class="flex items-center gap-3 p-4 bg-indigo-50/50 rounded-2xl border border-indigo-100 group">
                <div class="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center text-sm font-bold">
                  {{ idx + 1 }}
                </div>
                <input 
                  v-model="chapter.title"
                  class="flex-1 bg-transparent font-bold text-gray-800 focus:outline-none"
                />
                <span v-if="chapter.isAiGenerated" class="text-[10px] uppercase tracking-wider font-bold bg-indigo-100 text-indigo-600 px-2 py-1 rounded-md">AI 生成</span>
                <button 
                  @click="removeChapter(chapter.id)"
                  class="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-all"
                >
                  <Trash2 :size="16" />
                </button>
              </div>
              
              <div class="pl-12 space-y-2">
                <div v-for="(section, sIdx) in chapter.children" :key="section.id" class="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100 group hover:border-indigo-200 transition-colors">
                  <span class="text-xs font-bold text-gray-400">{{ idx + 1 }}.{{ sIdx + 1 }}</span>
                  <input 
                    v-model="section.title"
                    class="flex-1 bg-transparent text-sm text-gray-700 focus:outline-none"
                  />
                  <button 
                    @click="removeSubChapter(chapter.id, section.id)"
                    class="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition-all"
                  >
                    <Trash2 :size="14" />
                  </button>
                </div>
                <button 
                  @click="addSubChapter(chapter.id)"
                  class="flex items-center gap-2 text-xs text-indigo-600 font-medium hover:text-indigo-700 pl-3 py-2"
                >
                  <Plus :size="14" />
                  添加子章节
                </button>
              </div>
            </div>
            
            <!-- Add Level 1 Chapter -->
            <button 
              @click="addChapter"
              class="w-full flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-200 rounded-2xl text-gray-500 hover:border-indigo-300 hover:bg-indigo-50/30 hover:text-indigo-600 transition-all group"
            >
              <Plus :size="20" class="group-hover:scale-110 transition-transform" />
              <span class="font-bold">新增一级章节</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Step 3: Content -->
      <div v-if="step === 3" class="max-w-5xl mx-auto">
        <div class="bg-white rounded-3xl shadow-2xl border border-indigo-50 overflow-hidden">
          <div class="bg-indigo-600 p-6 flex items-center justify-between text-white">
            <div class="flex items-center gap-4">
              <div class="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center">
                <BookOpen :size="24" />
              </div>
              <div>
                <h2 class="text-xl font-bold">投标技术方案正文</h2>
                <p class="text-indigo-100 text-sm">已为您生成完整方案，可在线预览并导出</p>
              </div>
            </div>
            <div class="flex gap-3">
              <button 
                @click="step = 2"
                class="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-sm font-medium transition-colors"
              >
                修改大纲
              </button>
              <button 
                @click="exportToHtml"
                class="px-6 py-2 bg-white text-indigo-600 rounded-xl text-sm font-bold hover:bg-indigo-50 transition-colors flex items-center gap-2 shadow-lg"
              >
                <Download :size="18" />
                导出 HTML
              </button>
            </div>
          </div>

          <div class="flex h-[70vh]">
            <!-- Sidebar Navigation -->
            <div class="w-64 border-r border-gray-100 bg-gray-50/50 p-4 overflow-y-auto hidden md:block">
              <h3 class="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">章节目录</h3>
              <div class="space-y-1">
                <a 
                  v-for="section in contents"
                  :key="section.id" 
                  :href="`#section-${section.id}`"
                  class="block p-2 text-sm text-gray-600 hover:bg-indigo-50 hover:text-indigo-600 rounded-lg transition-colors truncate"
                >
                  {{ section.title }}
                </a>
              </div>
            </div>

            <!-- Content Area -->
            <div class="flex-1 overflow-y-auto p-8 md:p-12 space-y-12 scroll-smooth">
              <section v-for="section in contents" :key="section.id" :id="`section-${section.id}`" class="relative group">
                <div class="flex items-center justify-between mb-4">
                  <h3 class="text-2xl font-bold text-gray-900">{{ section.title }}</h3>
                  <div v-if="section.isAiGenerated" class="flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold border border-indigo-100">
                    <Sparkles :size="12" />
                    AI 智能生成
                  </div>
                </div>
                <div class="prose prose-indigo max-w-none text-gray-700 leading-relaxed">
                  <VueMarkdown :source="section.content" />
                </div>
                <div class="mt-6 pt-6 border-t border-gray-50 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                  <span class="text-xs text-gray-400 italic">最后更新：{{ new Date().toLocaleDateString() }}</span>
                  <button class="text-xs text-indigo-600 font-bold hover:underline">重新生成此章节</button>
                </div>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Clauses Sidebar -->
  <Transition
    enter-active-class="transition duration-300 ease-out"
    enter-from-class="translate-x-full"
    enter-to-class="translate-x-0"
    leave-active-class="transition duration-200 ease-in"
    leave-from-class="translate-x-0"
    leave-to-class="translate-x-full"
  >
    <div v-if="showClausesSidebar" class="fixed top-0 right-0 h-full w-96 bg-white shadow-2xl z-[60] border-l border-indigo-50 flex flex-col">
      <div class="p-6 border-b border-gray-50 flex items-center justify-between bg-indigo-600 text-white">
        <div class="flex items-center gap-2">
          <ShieldCheck :size="20" />
          <h3 class="font-bold">招标文件要点解析</h3>
        </div>
        <button @click="showClausesSidebar = false" class="p-1 hover:bg-white/20 rounded-lg transition-colors">
          <ChevronDown class="rotate-[-90deg]" :size="20" />
        </button>
      </div>
      
      <div class="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
        <div v-if="clauses.length === 0" class="py-20 text-center text-gray-400">
          <Loader2 class="animate-spin mx-auto mb-4" :size="32" />
          <p class="text-sm">正在加载解析结果...</p>
        </div>
        
        <template v-else>
          <!-- Disqualification Items -->
          <div class="space-y-3">
            <h4 class="text-xs font-bold text-red-600 uppercase tracking-widest flex items-center gap-2">
              <AlertCircle :size="14" />
              废标项 ({{ clauses.filter(c => c.type === '废标项').length }})
            </h4>
            <div class="space-y-2">
              <div v-for="clause in clauses.filter(c => c.type === '废标项')" :key="clause.id" class="p-3 bg-red-50 border border-red-100 rounded-xl text-xs text-red-800 leading-relaxed">
                {{ clause.content }}
              </div>
            </div>
          </div>

          <!-- Scoring Items -->
          <div class="space-y-3">
            <h4 class="text-xs font-bold text-emerald-600 uppercase tracking-widest flex items-center gap-2">
              <CheckCircle2 :size="14" />
              技术评分项 ({{ clauses.filter(c => c.type === '技术评分项').length }})
            </h4>
            <div class="space-y-2">
              <div v-for="clause in clauses.filter(c => c.type === '技术评分项')" :key="clause.id" class="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-xs text-emerald-800 leading-relaxed">
                {{ clause.content }}
              </div>
            </div>
          </div>

          <!-- Asterisk Items -->
          <div class="space-y-3">
            <h4 class="text-xs font-bold text-amber-600 uppercase tracking-widest flex items-center gap-2">
              <Sparkles :size="14" />
              加*项 ({{ clauses.filter(c => c.type === '加*项').length }})
            </h4>
            <div class="space-y-2">
              <div v-for="clause in clauses.filter(c => c.type === '加*项')" :key="clause.id" class="p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-800 leading-relaxed">
                {{ clause.content }}
              </div>
            </div>
          </div>
        </template>
      </div>
      
      <div class="p-4 bg-gray-50 border-t border-gray-100">
        <p class="text-[10px] text-gray-400 text-center italic">AI 自动解析仅供参考，请以招标文件原文为准</p>
      </div>
    </div>
  </Transition>
</template>

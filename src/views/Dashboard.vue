<script setup lang="ts">
import { onMounted, computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { 
  Plus, 
  Search, 
  Clock, 
  ChevronRight, 
  FileText, 
  AlertCircle,
  CheckCircle2,
  MoreVertical,
  Loader2,
  ArrowUpRight
} from 'lucide-vue-next';
import { useProjectStore } from '../stores/project';

const router = useRouter();
const projectStore = useProjectStore();

const showCreateModal = ref(false);
const newProjectData = ref({
  name: '',
  team: ''
});

onMounted(() => {
  projectStore.fetchProjects();
});

const handleCreateProject = async () => {
  if (!newProjectData.value.name) return;
  
  const id = await projectStore.createProject({
    name: newProjectData.value.name,
    team: newProjectData.value.team ? newProjectData.value.team.split(',').map(s => s.trim()) : [],
    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Default 7 days
  });
  
  showCreateModal.value = false;
  newProjectData.value = { name: '', team: '' };
  router.push(`/editor/${id}`);
};

const stats = computed(() => [
  { 
    name: '进行中项目', 
    value: projectStore.projects.filter(p => p.status !== 'completed').length, 
    icon: Clock, 
    color: 'text-indigo-600', 
    bg: 'bg-indigo-50' 
  },
  { 
    name: '已完成方案', 
    value: projectStore.projects.filter(p => p.status === 'completed').length, 
    icon: CheckCircle2, 
    color: 'text-emerald-600', 
    bg: 'bg-emerald-50' 
  },
  { 
    name: '待处理任务', 
    value: projectStore.tasks.filter(t => t.status !== 'done').length, 
    icon: AlertCircle, 
    color: 'text-amber-600', 
    bg: 'bg-amber-50' 
  },
]);

const getStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    parsing: '条款解析',
    outlining: '大纲调整',
    writing: '正文生成',
    completed: '已完成'
  };
  return labels[status] || status;
};

const startNewProject = () => {
  router.push('/editor/new');
};

const formatTime = (timestamp: any) => {
  if (!timestamp) return '刚刚';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' }).format(date);
};
</script>

<template>
  <div class="p-8">
    <div class="flex items-center justify-between mb-8">
      <div>
        <h1 class="text-3xl font-black text-gray-900 tracking-tight">工作台</h1>
        <p class="text-gray-500 text-sm mt-1 font-medium">
          欢迎回来，用户。您有 {{ projectStore.projects.length }} 个项目需要关注。
        </p>
      </div>
      <button 
        @click="showCreateModal = true"
        class="px-6 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 flex items-center gap-2 transition-all active:scale-95"
      >
        <Plus :size="18" />
        创建新投标项目
      </button>
    </div>

    <!-- Create Project Modal -->
    <div v-if="showCreateModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl">
        <h3 class="text-xl font-bold text-gray-900 mb-6">新建投标项目</h3>
        <div class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">项目名称 <span class="text-red-500">*</span></label>
            <input 
              v-model="newProjectData.name" 
              type="text" 
              placeholder="例如：某智慧城市建设项目技术标" 
              class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" 
            />
          </div>
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">团队成员 (可选)</label>
            <input 
              v-model="newProjectData.team" 
              type="text" 
              placeholder="输入成员姓名，用逗号分隔" 
              class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" 
            />
          </div>
        </div>
        <div class="flex gap-4 mt-8">
          <button @click="showCreateModal = false" class="flex-1 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all">取消</button>
          <button 
            @click="handleCreateProject" 
            :disabled="!newProjectData.name"
            class="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all disabled:opacity-50"
          >
            确认创建
          </button>
        </div>
      </div>
    </div>

    <!-- Stats Grid -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      <div v-for="stat in stats" :key="stat.name" class="bg-white p-6 rounded-3xl border border-indigo-50 shadow-sm flex items-center gap-4">
        <div :class="['w-12 h-12 rounded-2xl flex items-center justify-center', stat.bg]">
          <component :is="stat.icon" :class="stat.color" :size="24" />
        </div>
        <div>
          <p class="text-xs font-bold text-gray-400 uppercase tracking-wider">{{ stat.name }}</p>
          <p class="text-2xl font-black text-gray-900">{{ stat.value }}</p>
        </div>
      </div>
    </div>

    <!-- Project List -->
    <div class="bg-white rounded-[2.5rem] border border-indigo-50 shadow-sm overflow-hidden">
      <div class="p-8 border-b border-gray-50 flex items-center justify-between">
        <h2 class="text-xl font-bold text-gray-900">最近项目</h2>
        <div class="relative">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" :size="16" />
          <input 
            type="text" 
            placeholder="搜索项目..."
            class="pl-10 pr-4 py-2 bg-gray-50 border border-gray-100 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
          />
        </div>
      </div>

      <div class="p-4">
        <div v-if="projectStore.isLoading" class="py-20 flex flex-col items-center justify-center text-gray-400">
          <Loader2 class="animate-spin mb-4" :size="40" />
          <p class="font-medium">加载项目中...</p>
        </div>
        
        <div v-else-if="projectStore.projects.length === 0" class="py-20 text-center text-gray-400">
          <FileText class="mx-auto mb-4 opacity-20" :size="64" />
          <p class="font-medium">暂无项目，点击上方按钮开始创建</p>
        </div>

        <div v-else class="divide-y divide-gray-50">
          <div 
            v-for="project in projectStore.projects" 
            :key="project.id"
            class="p-6 hover:bg-indigo-50/30 transition-colors cursor-pointer group rounded-2xl"
            @click="router.push(`/project/${project.id}`)"
          >
            <div class="flex items-center justify-between mb-4">
              <div class="flex items-center gap-4">
                <div class="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                  <FileText :size="20" />
                </div>
                <div>
                  <h3 class="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">{{ project.name }}</h3>
                  <p class="text-xs text-gray-400 mt-1 flex items-center gap-2">
                    <Clock :size="12" />
                    最后更新于 {{ formatTime(project.updatedAt) }}
                  </p>
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button 
                  @click.stop="router.push(`/editor/${project.id}`)"
                  class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-white rounded-lg transition-all"
                >
                  <ArrowUpRight :size="18" />
                </button>
                <button class="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                  <MoreVertical :size="18" />
                </button>
              </div>
            </div>

            <div class="flex items-center gap-6">
              <div class="flex-1">
                <div class="flex items-center justify-between mb-2">
                  <span class="text-xs font-bold text-gray-500">完成进度</span>
                  <span class="text-xs font-black text-indigo-600">{{ project.progress }}%</span>
                </div>
                <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div 
                    class="h-full bg-indigo-600 transition-all duration-1000"
                    :style="{ width: `${project.progress}%` }"
                  />
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span :class="[
                  'px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider',
                  project.status === 'completed' ? 'bg-emerald-50 text-emerald-600' : 'bg-indigo-50 text-indigo-600'
                ]">
                  {{ getStatusLabel(project.status) }}
                </span>
                <ChevronRight class="text-gray-300 group-hover:text-indigo-400 transition-colors" :size="18" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

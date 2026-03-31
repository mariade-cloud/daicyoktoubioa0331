<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { 
  ArrowLeft, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  FileText,
  Users,
  Calendar,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Plus,
  Loader2
} from 'lucide-vue-next';
import { useProjectStore } from '../stores/project';

const route = useRoute();
const router = useRouter();
const projectStore = useProjectStore();
const projectId = route.params.id as string;

const showTaskModal = ref(false);
const showEditInfoModal = ref(false);
const editProjectName = ref('');
const editProjectTeam = ref<string[]>([]);

const newTask = ref({
  title: '',
  assigneeName: '',
  deadline: ''
});

onMounted(async () => {
  await projectStore.fetchProjectById(projectId);
  if (projectStore.currentProject) {
    editProjectName.value = projectStore.currentProject.name;
    editProjectTeam.value = projectStore.currentProject.team || [];
  }
});

const project = computed(() => projectStore.currentProject);

const handleUpdateProjectInfo = async () => {
  if (!editProjectName.value) return;
  await projectStore.updateProject(projectId, {
    name: editProjectName.value,
    team: editProjectTeam.value
  });
  showEditInfoModal.value = false;
};
const tasks = computed(() => projectStore.tasks);
const clauses = computed(() => projectStore.clauses);

const handleCreateTask = async () => {
  if (!newTask.value.title || !newTask.value.assigneeName) return;
  await projectStore.createTask(projectId, {
    ...newTask.value,
    status: 'todo',
    assigneeId: 'mock-id' // In real app, select from team
  });
  showTaskModal.value = false;
  newTask.value = { title: '', assigneeName: '', deadline: '' };
};

const updateTaskStatus = async (taskId: string, status: any) => {
  await projectStore.updateTaskStatus(projectId, taskId, status);
};

const riskClauses = computed(() => clauses.value.filter(c => c.type === '废标项').length);
const scoreClauses = computed(() => clauses.value.filter(c => c.type === '技术评分项').length);
const asteriskClauses = computed(() => clauses.value.filter(c => c.type === '加*项').length);
</script>

<template>
  <div class="p-8">
    <div v-if="!project" class="py-20 flex flex-col items-center justify-center text-gray-400">
      <Loader2 class="animate-spin mb-4" :size="40" />
      <p class="font-medium">加载项目详情...</p>
    </div>
    
    <div v-else class="max-w-5xl mx-auto">
      <button 
        @click="router.push('/')"
        class="flex items-center gap-2 text-gray-500 hover:text-indigo-600 transition-colors font-medium mb-8"
      >
        <ArrowLeft :size="18" />
        返回仪表盘
      </button>

      <div class="flex items-start justify-between mb-8">
        <div 
          @click="showEditInfoModal = true"
          class="cursor-pointer group"
        >
          <div class="flex items-center gap-3 mb-2">
            <h1 class="text-3xl font-black text-gray-900 group-hover:text-indigo-600 transition-colors">{{ project.name }}</h1>
            <span class="px-3 py-1 bg-indigo-50 text-indigo-600 text-xs font-bold rounded-full uppercase tracking-wider">
              {{ project.status === 'completed' ? '已完成' : '撰写中' }}
            </span>
          </div>
          <p class="text-gray-500 flex items-center gap-4">
            <span class="flex items-center gap-1 text-sm"><Calendar :size="14" /> 截止日期: {{ project.deadline }}</span>
            <span class="flex items-center gap-1 text-sm"><Users :size="14" /> 团队成员: {{ (project.team?.length || 0) + 1 }}人</span>
            <span class="text-xs text-indigo-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">点击编辑项目信息</span>
          </p>
        </div>
        <button 
          @click="router.push(`/editor/${project.id}`)"
          class="px-8 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 flex items-center gap-2"
        >
          <Sparkles :size="18" />
          进入编辑器
        </button>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
        <!-- Progress Card -->
        <div class="md:col-span-2 bg-white p-8 rounded-3xl border border-indigo-50 shadow-sm">
          <div class="flex items-center justify-between mb-6">
            <h3 class="font-bold text-gray-900 flex items-center gap-2">
              <Clock :size="18" class="text-indigo-600" />
              总体进度
            </h3>
            <span class="text-xs font-bold text-indigo-600">已完成 {{ tasks.filter(t => t.status === 'done').length }}/{{ tasks.length }} 个任务</span>
          </div>
          <div class="flex items-end gap-4 mb-4">
            <span class="text-5xl font-black text-indigo-600">{{ project.progress }}%</span>
            <span class="text-gray-400 text-sm mb-2">基于任务完成情况</span>
          </div>
          <div class="h-4 bg-gray-100 rounded-full overflow-hidden">
            <div 
              class="h-full bg-indigo-600 transition-all duration-1000"
              :style="{ width: `${project.progress}%` }"
            />
          </div>
        </div>

        <!-- Team Card -->
        <div class="bg-white p-8 rounded-3xl border border-indigo-50 shadow-sm">
          <h3 class="font-bold text-gray-900 mb-6 flex items-center gap-2">
            <Users :size="18" class="text-indigo-600" />
            项目团队
          </h3>
          <div class="space-y-4">
            <!-- Owner -->
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-[10px]">
                U
              </div>
              <div>
                <p class="text-sm font-bold text-gray-900">项目负责人</p>
                <p class="text-[10px] text-gray-400">项目负责人</p>
              </div>
            </div>
            <!-- Other Members -->
            <div v-for="member in project.team" :key="member" class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 font-bold text-[10px]">
                {{ member[0] }}
              </div>
              <div>
                <p class="text-sm font-bold text-gray-900">{{ member }}</p>
                <p class="text-[10px] text-gray-400">团队成员</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Tasks Section -->
      <div class="bg-white rounded-3xl border border-indigo-50 shadow-sm overflow-hidden mb-8">
        <div class="p-6 border-b border-gray-50 flex items-center justify-between">
          <h3 class="font-bold text-gray-900 flex items-center gap-2">
            <FileText :size="18" class="text-indigo-600" />
            任务分发与协作
          </h3>
          <button 
            @click="showTaskModal = true"
            class="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold hover:bg-indigo-100 flex items-center gap-2"
          >
            <Plus :size="14" />
            分配新任务
          </button>
        </div>
        <div class="p-6">
          <div v-if="tasks.length === 0" class="text-center py-10 text-gray-400">
            <p class="text-sm">暂无任务分配，点击上方按钮开始协作</p>
          </div>
          <div v-else class="space-y-4">
            <div v-for="task in tasks" :key="task.id" class="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border border-gray-100">
              <div class="flex items-center gap-4">
                <div :class="[
                  'w-2 h-2 rounded-full',
                  task.status === 'done' ? 'bg-emerald-500' : 
                  task.status === 'doing' ? 'bg-indigo-500' : 'bg-gray-300'
                ]"></div>
                <div>
                  <p class="text-sm font-bold text-gray-900">{{ task.title }}</p>
                  <p class="text-[10px] text-gray-400">负责人: {{ task.assigneeName }} | 截止: {{ task.deadline }}</p>
                </div>
              </div>
              <select 
                :value="task.status"
                @change="(e) => updateTaskStatus(task.id, (e.target as HTMLSelectElement).value)"
                class="bg-white border border-gray-200 rounded-lg px-3 py-1 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="todo">待处理</option>
                <option value="doing">进行中</option>
                <option value="reviewing">审核中</option>
                <option value="done">已完成</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- Clauses Summary -->
      <div class="bg-white rounded-3xl border border-indigo-50 shadow-sm overflow-hidden">
        <div class="p-6 border-b border-gray-50 flex items-center justify-between">
          <h3 class="font-bold text-gray-900 flex items-center gap-2">
            <ShieldCheck :size="18" class="text-indigo-600" />
            关键响应条款摘要
          </h3>
          <button class="text-xs text-indigo-600 font-bold hover:underline">查看全部解析</button>
        </div>
        <div class="p-6">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="p-4 bg-red-50 rounded-2xl border border-red-100">
              <p class="text-[10px] font-bold text-red-600 uppercase mb-1">废标风险</p>
              <p class="text-2xl font-black text-red-600">{{ riskClauses }}</p>
            </div>
            <div class="p-4 bg-emerald-50 rounded-2xl border border-emerald-100">
              <p class="text-[10px] font-bold text-emerald-600 uppercase mb-1">技术评分项</p>
              <p class="text-2xl font-black text-emerald-600">{{ scoreClauses }}</p>
            </div>
            <div class="p-4 bg-amber-50 rounded-2xl border border-amber-100">
              <p class="text-[10px] font-bold text-amber-600 uppercase mb-1">关键加*项</p>
              <p class="text-2xl font-black text-amber-600">{{ asteriskClauses }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Task Modal -->
    <div v-if="showTaskModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2.5rem] w-full max-w-md p-8 shadow-2xl">
        <h3 class="text-xl font-bold text-gray-900 mb-6">分配新任务</h3>
        <div class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">任务标题</label>
            <input v-model="newTask.title" type="text" placeholder="例如：编写第三章技术方案" class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">负责人</label>
            <input v-model="newTask.assigneeName" type="text" placeholder="输入成员姓名" class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">截止日期</label>
            <input v-model="newTask.deadline" type="date" class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
        </div>
        <div class="flex gap-4 mt-8">
          <button @click="showTaskModal = false" class="flex-1 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all">取消</button>
          <button @click="handleCreateTask" class="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all">确认分配</button>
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
            <input v-model="editProjectName" type="text" class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">团队成员 (用逗号分隔)</label>
            <input 
              :value="editProjectTeam.join(', ')" 
              @input="(e) => editProjectTeam = (e.target as HTMLInputElement).value.split(',').map(s => s.trim())"
              type="text" 
              class="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" 
            />
          </div>
        </div>
        <div class="flex gap-4 mt-8">
          <button @click="showEditInfoModal = false" class="flex-1 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all">取消</button>
          <button @click="handleUpdateProjectInfo" class="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

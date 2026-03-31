<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue';
import { 
  Search, 
  Upload, 
  FileText, 
  Trash2, 
  Download, 
  Filter,
  MoreVertical,
  Plus,
  Loader2,
  AlertCircle,
  Folder as FolderIcon,
  FolderPlus,
  ChevronRight,
  Users,
  ArrowLeft,
  FileUp,
  X
} from 'lucide-vue-next';
import { useKnowledgeStore, type Folder, type KnowledgeFile } from '../stores/knowledge';
import { cn } from '../lib/utils';

const knowledgeStore = useKnowledgeStore();
const currentFolderId = ref<string | null>(null);
const searchQuery = ref('');
const showCreateFolderModal = ref(false);
const showUploadModal = ref(false);
const showPermissionsModal = ref(false);
const selectedFolder = ref<Folder | null>(null);

const newFolderName = ref('');
const folderPermissions = ref(''); // Comma separated emails/UIDs for demo

const uploadTargetFolderId = ref<string | null>(null);
const uploadFileType = ref<'招标文件' | '参考素材' | '模板'>('参考素材');

onMounted(() => {
  knowledgeStore.fetchFolders();
});

// Watch for folder changes to fetch files
watch(currentFolderId, (newId) => {
  knowledgeStore.fetchFilesByFolder(newId as any);
}, { immediate: true });

const currentFolders = computed(() => {
  return knowledgeStore.folders.filter(f => f.parentId === currentFolderId.value);
});

const currentFiles = computed(() => {
  return knowledgeStore.knowledgeFiles.filter(f => 
    f.name.toLowerCase().includes(searchQuery.value.toLowerCase())
  );
});

const breadcrumbs = computed(() => {
  const crumbs: { id: string | null, name: string }[] = [{ id: null, name: '根目录' }];
  if (!currentFolderId.value) return crumbs;

  let current = knowledgeStore.folders.find(f => f.id === currentFolderId.value);
  const path: { id: string | null, name: string }[] = [];
  
  while (current) {
    path.unshift({ id: current.id, name: current.name });
    current = knowledgeStore.folders.find(f => f.id === current.parentId);
  }
  
  return [...crumbs, ...path];
});

const navigateToFolder = (id: string | null) => {
  currentFolderId.value = id;
};

const handleCreateFolder = async () => {
  if (!newFolderName.value.trim()) return;
  await knowledgeStore.createFolder(newFolderName.value, currentFolderId.value);
  newFolderName.value = '';
  showCreateFolderModal.value = false;
};

const openPermissionsModal = (folder: Folder) => {
  selectedFolder.value = folder;
  folderPermissions.value = folder.permissions.join(', ');
  showPermissionsModal.value = true;
};

const handleUpdatePermissions = async () => {
  if (!selectedFolder.value) return;
  const perms = folderPermissions.value.split(',').map(p => p.trim()).filter(p => p);
  await knowledgeStore.updateFolderPermissions(selectedFolder.value.id, perms);
  showPermissionsModal.value = false;
};

const handleFileUpload = async (e: Event) => {
  const target = e.target as HTMLInputElement;
  const files = target.files;
  if (!files) return;

  const targetId = uploadTargetFolderId.value || currentFolderId.value;
  if (!targetId) {
    alert('请选择目标文件夹');
    return;
  }

  for (const file of Array.from(files)) {
    await knowledgeStore.uploadFile({
      name: file.name,
      folderId: targetId,
      type: uploadFileType.value,
      size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
      url: '#' // Mock URL
    });
  }
  showUploadModal.value = false;
};

const formatTime = (timestamp: any) => {
  if (!timestamp) return '刚刚';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric' }).format(date);
};

const openGlobalUpload = () => {
  uploadTargetFolderId.value = currentFolderId.value;
  showUploadModal.value = true;
};
</script>

<template>
  <div class="p-8 max-w-7xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
      <div>
        <h1 class="text-3xl font-black text-gray-900 tracking-tight">知识库管理</h1>
        <p class="text-gray-500 text-sm mt-1 font-medium italic">
          支持层级文件夹管理、权限分配及多类型素材归档
        </p>
      </div>
      <div class="flex items-center gap-3">
        <button 
          @click="showCreateFolderModal = true"
          class="px-4 py-2.5 bg-white border border-indigo-100 text-indigo-600 rounded-xl text-sm font-bold hover:bg-indigo-50 transition-all flex items-center gap-2 shadow-sm"
        >
          <FolderPlus :size="18" />
          新建文件夹
        </button>
        <button 
          @click="openGlobalUpload"
          class="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 flex items-center gap-2 transition-all active:scale-95"
        >
          <FileUp :size="18" />
          全局上传
        </button>
      </div>
    </div>

    <!-- Breadcrumbs & Search -->
    <div class="flex flex-col md:flex-row md:items-center gap-4 mb-8">
      <nav class="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide flex-1">
        <div v-for="(crumb, index) in breadcrumbs" :key="crumb.id || 'root'" class="flex items-center shrink-0">
          <button 
            @click="navigateToFolder(crumb.id)"
            :class="cn(
              'px-3 py-1.5 rounded-lg text-sm font-bold transition-all',
              crumb.id === currentFolderId ? 'bg-indigo-600 text-white shadow-md' : 'text-gray-500 hover:bg-gray-100'
            )"
          >
            {{ crumb.name }}
          </button>
          <ChevronRight v-if="index < breadcrumbs.length - 1" :size="16" class="text-gray-300 mx-1" />
        </div>
      </nav>
      
      <div class="relative w-full md:w-80">
        <Search class="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" :size="18" />
        <input 
          v-model="searchQuery"
          type="text" 
          placeholder="搜索文件..."
          class="w-full pl-12 pr-4 py-2.5 bg-white border border-indigo-50 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm transition-all"
        />
      </div>
    </div>

    <!-- Content Grid -->
    <div v-if="knowledgeStore.isLoading" class="py-20 flex flex-col items-center justify-center text-gray-400">
      <Loader2 class="animate-spin mb-4" :size="40" />
      <p class="font-medium">同步云端数据...</p>
    </div>

    <div v-else class="space-y-8">
      <!-- Folders Section -->
      <div v-if="currentFolders.length > 0">
        <h2 class="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 px-1">文件夹 ({{ currentFolders.length }})</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div 
            v-for="folder in currentFolders" 
            :key="folder.id"
            class="group bg-white p-4 rounded-2xl border border-indigo-50 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all cursor-pointer relative"
            @click="navigateToFolder(folder.id)"
          >
            <div class="flex items-start justify-between mb-3">
              <div class="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <FolderIcon :size="24" />
              </div>
              <div class="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  @click.stop="openPermissionsModal(folder)"
                  class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                  title="分配权限"
                >
                  <Users :size="16" />
                </button>
                <button 
                  @click.stop="knowledgeStore.deleteFolder(folder.id)"
                  class="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <Trash2 :size="16" />
                </button>
              </div>
            </div>
            <h3 class="font-bold text-gray-900 truncate">{{ folder.name }}</h3>
            <p class="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider">
              {{ folder.permissions.length }} 位成员有权访问
            </p>
          </div>
        </div>
      </div>

      <!-- Files Section -->
      <div>
        <h2 class="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 px-1">文件 ({{ currentFiles.length }})</h2>
        <div v-if="currentFiles.length === 0" class="py-12 bg-white border border-dashed border-indigo-100 rounded-[2rem] flex flex-col items-center justify-center text-gray-400">
          <FileText class="mb-4 opacity-20" :size="48" />
          <p class="font-medium">当前目录下暂无文件</p>
          <button 
            v-if="currentFolderId"
            @click="openGlobalUpload"
            class="mt-4 text-indigo-600 font-bold hover:underline"
          >
            立即上传
          </button>
        </div>
        
        <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div v-for="file in currentFiles" :key="file.id" class="bg-white p-5 rounded-2xl border border-indigo-50 shadow-sm hover:shadow-lg transition-all group">
            <div class="flex items-start justify-between mb-4">
              <div class="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                <FileText :size="24" />
              </div>
              <div class="flex items-center gap-1">
                <button class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all">
                  <Download :size="16" />
                </button>
                <button 
                  @click="knowledgeStore.deleteFile(file.id)"
                  class="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <Trash2 :size="16" />
                </button>
              </div>
            </div>
            
            <h3 class="font-bold text-gray-900 mb-1 truncate">{{ file.name }}</h3>
            <div class="flex items-center justify-between mt-4">
              <span class="px-2.5 py-0.5 bg-indigo-50 text-indigo-600 text-[10px] font-bold uppercase tracking-wider rounded-full">
                {{ file.type }}
              </span>
              <p class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{{ file.size }} • {{ formatTime(file.createdAt) }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Folder Modal -->
    <div v-if="showCreateFolderModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2rem] w-full max-w-md p-8 shadow-2xl">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-xl font-bold text-gray-900">新建文件夹</h3>
          <button @click="showCreateFolderModal = false" class="text-gray-400 hover:text-gray-600">
            <X :size="24" />
          </button>
        </div>
        <div class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">文件夹名称</label>
            <input 
              v-model="newFolderName"
              type="text" 
              placeholder="例如：2024年案例库"
              class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            />
          </div>
          <button 
            @click="handleCreateFolder"
            class="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            确定创建
          </button>
        </div>
      </div>
    </div>

    <!-- Permissions Modal -->
    <div v-if="showPermissionsModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2rem] w-full max-w-md p-8 shadow-2xl">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-xl font-bold text-gray-900">分配文件夹权限</h3>
          <button @click="showPermissionsModal = false" class="text-gray-400 hover:text-gray-600">
            <X :size="24" />
          </button>
        </div>
        <div class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">有权访问的用户 (邮箱/UID, 逗号分隔)</label>
            <textarea 
              v-model="folderPermissions"
              rows="4"
              placeholder="user1@example.com, user2@example.com"
              class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
            ></textarea>
          </div>
          <button 
            @click="handleUpdatePermissions"
            class="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            保存设置
          </button>
        </div>
      </div>
    </div>

    <!-- Upload Modal -->
    <div v-if="showUploadModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2rem] w-full max-w-md p-8 shadow-2xl">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-xl font-bold text-gray-900">上传文件</h3>
          <button @click="showUploadModal = false" class="text-gray-400 hover:text-gray-600">
            <X :size="24" />
          </button>
        </div>
        
        <div class="space-y-6">
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">目标文件夹</label>
            <select 
              v-model="uploadTargetFolderId"
              class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm appearance-none"
            >
              <option :value="null">根目录</option>
              <option v-for="f in knowledgeStore.folders" :key="f.id" :value="f.id">{{ f.name }}</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">文件类型</label>
            <div class="grid grid-cols-3 gap-2">
              <button 
                v-for="type in ['招标文件', '参考素材', '模板']" 
                :key="type"
                @click="uploadFileType = type as any"
                :class="cn(
                  'py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border',
                  uploadFileType === type ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-100 hover:border-indigo-200'
                )"
              >
                {{ type }}
              </button>
            </div>
          </div>

          <div class="border-2 border-dashed border-indigo-100 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 hover:bg-indigo-50/50 transition-all cursor-pointer relative group">
            <input 
              type="file" 
              multiple 
              @change="handleFileUpload"
              class="absolute inset-0 opacity-0 cursor-pointer"
            />
            <div class="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm group-hover:scale-110 transition-transform">
              <Plus :size="24" />
            </div>
            <p class="text-xs font-bold text-gray-500">点击或拖拽文件上传</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
</style>

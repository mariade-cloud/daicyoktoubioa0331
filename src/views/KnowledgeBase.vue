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
const uploadTags = ref('');

const activeActionMenuFolderId = ref<string | null>(null);

const toggleActionMenu = (folderId: string) => {
  activeActionMenuFolderId.value = activeActionMenuFolderId.value === folderId ? null : folderId;
};

const closeActionMenu = () => {
  activeActionMenuFolderId.value = null;
};

onMounted(() => {
  knowledgeStore.fetchFolders();
});

// Watch for folder changes to fetch files
watch(currentFolderId, (newId) => {
  knowledgeStore.fetchFilesByFolder(newId as any);
}, { immediate: true });

const getParentChain = (folderId: string | null) => {
  const chain: Folder[] = [];
  let current = knowledgeStore.folders.find(f => f.id === folderId);
  while (current) {
    chain.unshift(current);
    current = current.parentId ? knowledgeStore.folders.find(f => f.id === current.parentId) : null;
  }
  return chain;
};

const currentFolders = computed(() => {
  return knowledgeStore.folders.filter(f => f.parentId === currentFolderId.value);
});

const currentFiles = computed(() => {
  return knowledgeStore.knowledgeFiles.filter(f => 
    f.name.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    f.tags?.some(tag => tag.toLowerCase().includes(searchQuery.value.toLowerCase()))
  );
});

const currentDepth = computed(() => {
  if (!currentFolderId.value) return 1;
  return getParentChain(currentFolderId.value).length + 1;
});

const getEffectivePermissions = (folder: Folder) => {
  const chain = folder.parentId ? getParentChain(folder.parentId) : [];
  const perms = new Set<string>();
  chain.forEach(f => f.permissions.forEach(p => perms.add(p)));
  folder.permissions.forEach(p => perms.add(p));
  return Array.from(perms);
};

const breadcrumbs = computed(() => {
  const crumbs: { id: string | null, name: string }[] = [{ id: null, name: '根目录' }];
  if (!currentFolderId.value) return crumbs;

  let current = knowledgeStore.folders.find(f => f.id === currentFolderId.value);
  const path: { id: string | null, name: string }[] = [];
  
  while (current) {
    path.unshift({ id: current.id, name: current.name });
    current = knowledgeStore.folders.find(f => f.id === current.parentId);
  }
  
  const all = [...crumbs, ...path];
  return all.slice(-3);
});

const navigateToFolder = (id: string | null) => {
  currentFolderId.value = id;
};

const expandedFolders = ref<Set<string>>(new Set());

const toggleFolderExpand = (folderId: string) => {
  if (expandedFolders.value.has(folderId)) {
    expandedFolders.value.delete(folderId);
  } else {
    expandedFolders.value.add(folderId);
  }
};

const buildTree = () => {
  const lookup = new Map<string, (Folder & { children: Folder[] })>();
  knowledgeStore.folders.forEach(f => lookup.set(f.id, { ...f, children: [] }));

  const roots: (Folder & { children: Folder[] })[] = [];
  for (const folder of lookup.values()) {
    if (folder.parentId) {
      const parent = lookup.get(folder.parentId);
      if (parent) parent.children.push(folder);
    } else {
      roots.push(folder);
    }
  }
  return roots;
};

const folderTree = computed(() => buildTree());

const rootFolders = computed(() => knowledgeStore.folders.filter(f => !f.parentId));
const childMap = computed(() => {
  const map = new Map<string, Folder[]>();
  knowledgeStore.folders.forEach(f => {
    if (f.parentId) {
      const list = map.get(f.parentId) || [];
      list.push(f);
      map.set(f.parentId, list);
    }
  });
  return map;
});

const openCreateChildModal = (folder: Folder | null) => {
  selectedFolder.value = folder;
  showCreateFolderModal.value = true;
};

const showRenameFolderModal = ref(false);
const showMoveFolderModal = ref(false);
const moveTargetFolderId = ref<string | null>(null);

const openRenameModal = (folder: Folder) => {
  selectedFolder.value = folder;
  newFolderName.value = folder.name;
  showRenameFolderModal.value = true;
};

const handleRenameFolder = async () => {
  if (!selectedFolder.value || !newFolderName.value.trim()) return;
  await knowledgeStore.renameFolder(selectedFolder.value.id, newFolderName.value.trim());
  selectedFolder.value = null;
  newFolderName.value = '';
  showRenameFolderModal.value = false;
};

const openMoveModal = (folder: Folder) => {
  selectedFolder.value = folder;
  moveTargetFolderId.value = folder.parentId;
  showMoveFolderModal.value = true;
};

const handleMoveFolder = async () => {
  if (!selectedFolder.value) return;
  try {
    await knowledgeStore.moveFolder(selectedFolder.value.id, moveTargetFolderId.value || null);
    selectedFolder.value = null;
    moveTargetFolderId.value = null;
    showMoveFolderModal.value = false;
  } catch (error) {
    alert(error instanceof Error ? error.message : '移动失败');
  }
};

const handleCreateFolder = async () => {
  if (!newFolderName.value.trim()) return;

  const parentId = selectedFolder.value ? selectedFolder.value.id : currentFolderId.value;
  const depth = parentId ? getParentChain(parentId).length + 1 : 1;
  if (depth > 3) {
    alert('最深只能创建到 3 级文件夹');
    return;
  }

  await knowledgeStore.createFolder(newFolderName.value, parentId);
  newFolderName.value = '';
  selectedFolder.value = null;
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

  const tags = uploadTags.value.split(',').map(t => t.trim()).filter(Boolean);

  for (const file of Array.from(files)) {
    await knowledgeStore.uploadFile({
      name: file.name,
      folderId: targetId,
      type: uploadFileType.value,
      size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
      url: '#', // Mock URL
      tags
    });
  }
  uploadTags.value = '';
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

    <!-- Content Layout -->
    <div v-if="knowledgeStore.isLoading" class="py-20 flex flex-col items-center justify-center text-gray-400">
      <Loader2 class="animate-spin mb-4" :size="40" />
      <p class="font-medium">同步云端数据...</p>
    </div>

    <div v-else class="flex gap-6">
      <!-- 左区：树形结构 + 操作 -->
      <aside @click="closeActionMenu" class="w-[280px] bg-white border border-indigo-50 rounded-2xl shadow-sm p-4 h-[calc(100vh-220px)] overflow-y-auto">
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-base font-black text-gray-900">知识库目录</h2>
          <button @click="showCreateFolderModal = true" class="text-xs font-bold text-indigo-600">+ 新建</button>
        </div>
        <div class="relative mb-4">
          <Search class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" :size="16" />
          <input v-model="searchQuery" type="text" placeholder="搜索文件夹" class="w-full pl-10 pr-3 py-2 bg-gray-50 border border-indigo-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-300" />
        </div>
        <div class="space-y-2">
          <template v-for="folder in rootFolders" :key="folder.id">
            <div class="border border-indigo-100 rounded-lg px-3 py-2">
              <div class="flex items-center justify-between gap-2 relative">
                <div class="flex items-center gap-2">
                  <button @click="toggleFolderExpand(folder.id)" class="w-5 h-5 rounded border text-xs">{{ expandedFolders.has(folder.id) ? '-' : '+' }}</button>
                  <button @click="navigateToFolder(folder.id)" class="text-sm font-medium text-gray-700 hover:text-indigo-600">{{ folder.name }}</button>
                </div>
                <div class="relative">
                  <button @click.stop="toggleActionMenu(folder.id)" class="p-1 rounded-full hover:bg-slate-100">
                    <MoreVertical class="text-gray-500" :size="14" />
                  </button>
                  <transition name="fade">
                    <div v-if="activeActionMenuFolderId === folder.id" class="absolute right-0 top-8 w-44 bg-white border border-indigo-100 rounded-xl shadow-lg z-50" @click.stop>
                      <button @click.stop="openCreateChildModal(folder); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-indigo-50 text-indigo-600 font-medium">新建子文件夹</button>
                      <button @click.stop="openRenameModal(folder); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">重命名</button>
                      <button @click.stop="openMoveModal(folder); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">移动到</button>
                      <button @click.stop="openPermissionsModal(folder); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">权限设置</button>
                      <button @click.stop="if (confirm('确定删除文件夹及其所有子项？')) { knowledgeStore.deleteFolder(folder.id); closeActionMenu(); }" class="w-full text-left px-3 py-2 hover:bg-red-50 text-red-500">删除</button>
                    </div>
                  </transition>
                </div>
              </div>
              <ul v-if="expandedFolders.has(folder.id)" class="pl-4 mt-2 space-y-2">
                <li v-for="sub in childMap.get(folder.id) || []" :key="sub.id">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1">
                      <button @click="toggleFolderExpand(sub.id)" class="w-4 h-4 rounded border text-xs">{{ expandedFolders.has(sub.id) ? '-' : '+' }}</button>
                      <button @click="navigateToFolder(sub.id)" class="text-sm text-gray-700 hover:text-indigo-600">{{ sub.name }}</button>
                    </div>
                    <div class="relative">
                      <button @click.stop="toggleActionMenu(sub.id)" class="p-1 rounded-full hover:bg-slate-100">
                        <MoreVertical class="text-gray-500" :size="14" />
                      </button>
                      <transition name="fade">
                        <div v-if="activeActionMenuFolderId === sub.id" class="absolute right-0 top-7 w-44 bg-white border border-indigo-100 rounded-xl shadow-lg z-50" @click.stop>
                          <button @click.stop="openCreateChildModal(sub); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-indigo-50 text-indigo-600 font-medium">新建子文件夹</button>
                          <button @click.stop="openRenameModal(sub); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">重命名</button>
                          <button @click.stop="openMoveModal(sub); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">移动到</button>
                          <button @click.stop="openPermissionsModal(sub); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">权限设置</button>
                          <button @click.stop="if (confirm('确定删除文件夹及其所有子项？')) { knowledgeStore.deleteFolder(sub.id); closeActionMenu(); }" class="w-full text-left px-3 py-2 hover:bg-red-50 text-red-500">删除</button>
                        </div>
                      </transition>
                    </div>
                  </div>
                  <ul v-if="expandedFolders.has(sub.id)" class="pl-4 mt-1 space-y-1">
                    <li v-for="sub2 in childMap.get(sub.id) || []" :key="sub2.id" class="flex items-center justify-between text-xs text-gray-600 relative">
                      <button @click="navigateToFolder(sub2.id)">- {{ sub2.name }}</button>
                      <div class="relative">
                        <button @click.stop="toggleActionMenu(sub2.id)" class="p-1 rounded-full hover:bg-slate-100">
                          <MoreVertical class="text-gray-500" :size="14" />
                        </button>
                        <transition name="fade">
                          <div v-if="activeActionMenuFolderId === sub2.id" class="absolute right-0 top-6 w-44 bg-white border border-indigo-100 rounded-xl shadow-lg z-50" @click.stop>
                            <button @click.stop="openCreateChildModal(sub2); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-indigo-50 text-indigo-600 font-medium">新建子文件夹</button>
                            <button @click.stop="openRenameModal(sub2); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">重命名</button>
                            <button @click.stop="openMoveModal(sub2); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">移动到</button>
                            <button @click.stop="openPermissionsModal(sub2); closeActionMenu()" class="w-full text-left px-3 py-2 hover:bg-gray-50">权限设置</button>
                            <button @click.stop="if (confirm('确定删除文件夹及其所有子项？')) { knowledgeStore.deleteFolder(sub2.id); closeActionMenu(); }" class="w-full text-left px-3 py-2 hover:bg-red-50 text-red-500">删除</button>
                          </div>
                        </transition>
                      </div>
                    </li>
                  </ul>
                </li>
              </ul>
            </div>
          </template>
        </div>
      </aside>

      <!-- 右区：文件列表 -->
      <section class="flex-1 bg-white border border-indigo-50 rounded-2xl shadow-sm p-6 overflow-auto h-[calc(100vh-220px)]">
        <div class="flex items-center justify-between mb-6">
          <div>
            <h2 class="text-lg font-black">文件列表</h2>
            <p class="text-sm text-gray-500">当前路径：{{ breadcrumbs.map(b => b.name).join(' / ') }}</p>
          </div>
          <button @click="openGlobalUpload" class="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700">上传素材</button>
        </div>

        <div class="overflow-x-auto">
          <table class="min-w-full text-left text-sm border-separate border-spacing-y-3">
            <thead>
              <tr>
                <th class="py-3 px-4 font-black text-gray-600">文件名</th>
                <th class="py-3 px-4 font-black text-gray-600">标签</th>
                <th class="py-3 px-4 font-black text-gray-600">大小</th>
                <th class="py-3 px-4 font-black text-gray-600">上传时间</th>
                <th class="py-3 px-4 font-black text-gray-600">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="file in currentFiles" :key="file.id" class="bg-white border rounded-xl">
                <td class="py-3 px-4 font-medium text-gray-800">{{ file.name }}</td>
                <td class="py-3 px-4">
                  <span v-for="tag in file.tags || []" :key="file.id+tag" class="inline-block px-2 py-1 mr-1 bg-indigo-50 text-indigo-600 text-xs rounded-full">{{ tag }}</span>
                </td>
                <td class="py-3 px-4 text-gray-600">{{ file.size }}</td>
                <td class="py-3 px-4 text-gray-600">{{ formatTime(file.createdAt) }}</td>
                <td class="py-3 px-4">
                  <button class="text-indigo-600 mr-2">下载</button>
                  <button @click="knowledgeStore.deleteFile(file.id)" class="text-red-500">删除</button>
                </td>
              </tr>
              <tr v-if="currentFiles.length === 0">
                <td colspan="5" class="py-10 text-center text-gray-400">当前目录暂无文件，点击“上传素材”进行添加。</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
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
          <p class="text-xs text-gray-400 mb-2">当前层级：{{ currentDepth }}，最多 3 级</p>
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

    <!-- Rename Modal -->
    <div v-if="showRenameFolderModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2rem] w-full max-w-md p-8 shadow-2xl">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-xl font-bold text-gray-900">重命名文件夹</h3>
          <button @click="showRenameFolderModal = false" class="text-gray-400 hover:text-gray-600">
            <X :size="24" />
          </button>
        </div>
        <div class="space-y-4">
          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">新名称</label>
            <input 
              v-model="newFolderName"
              type="text"
              class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
            />
          </div>
          <button 
            @click="handleRenameFolder"
            class="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            确定重命名
          </button>
        </div>
      </div>
    </div>

    <!-- Move Modal -->
    <div v-if="showMoveFolderModal" class="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div class="bg-white rounded-[2rem] w-full max-w-md p-8 shadow-2xl">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-xl font-bold text-gray-900">移动文件夹</h3>
          <button @click="showMoveFolderModal = false" class="text-gray-400 hover:text-gray-600">
            <X :size="24" />
          </button>
        </div>
        <div class="space-y-4">
          <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">目标目录</label>
          <select v-model="moveTargetFolderId" class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm">
            <option :value="null">根目录</option>
            <option v-for="f in knowledgeStore.folders" :key="f.id" :value="f.id">{{ f.name }}</option>
          </select>
          <button 
            @click="handleMoveFolder"
            class="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
          >
            确定移动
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

          <div>
            <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">文件标签 (逗号分隔)</label>
            <input
              v-model="uploadTags"
              type="text"
              placeholder="例如：合同, 立项, 标书"
              class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-sm"
            />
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

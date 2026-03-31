import { defineStore } from 'pinia';
import { ref, onUnmounted } from 'vue';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  doc, 
  serverTimestamp,
  orderBy,
  getDocs
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  ownerId: string;
  permissions: string[];
  createdAt: any;
  updatedAt: any;
}

export interface KnowledgeFile {
  id: string;
  name: string;
  folderId: string;
  type: '招标文件' | '参考素材' | '模板';
  size: string;
  url: string;
  tags: string[];
  ownerId: string;
  createdAt: any;
}

export const useKnowledgeStore = defineStore('knowledge', () => {
  const folders = ref<Folder[]>([]);
  const knowledgeFiles = ref<KnowledgeFile[]>([]);
  const isLoading = ref(false);

  let unsubscribeFolders: (() => void) | null = null;
  let unsubscribeFiles: (() => void) | null = null;

  let hasInitializedDefaults = false;

  const getParentChain = (parentId: string | null): Folder[] => {
    const chain: Folder[] = [];
    let current = folders.value.find(f => f.id === parentId);
    while (current) {
      chain.unshift(current);
      current = current.parentId ? folders.value.find(f => f.id === current.parentId) : null;
    }
    return chain;
  };

  const getFolderDepth = (parentId: string | null): number => {
    if (!parentId) return 1;
    const parent = folders.value.find(f => f.id === parentId);
    if (!parent) return 1;
    return 1 + getFolderDepth(parent.parentId);
  };

  const getEffectivePermissions = (folderId: string | null): string[] => {
    if (!folderId) return [];
    const chain = getParentChain(folderId);
    const perms = new Set<string>();
    chain.forEach(f => f.permissions.forEach(p => perms.add(p)));
    return Array.from(perms);
  };

  const createDefaultFolders = async () => {
    if (hasInitializedDefaults) return;
    if (folders.value.length > 0) {
      hasInitializedDefaults = true;
      return;
    }

    const defaultNames = ['案例库', '产品库', '资质库'];
    for (const name of defaultNames) {
      await addDoc(collection(db, 'folders'), {
        name,
        parentId: null,
        ownerId: 'anonymous',
        permissions: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    hasInitializedDefaults = true;
  };

  const fetchFolders = () => {
    console.log('Fetching folders...');
    isLoading.value = true;
    
    const q = query(collection(db, 'folders'));

    unsubscribeFolders = onSnapshot(q, async (snapshot) => {
      console.log('Folders snapshot:', snapshot.docs.length, 'documents');
      folders.value = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Folder[];
      console.log('Folders loaded:', folders.value);
      isLoading.value = false;

      if (!hasInitializedDefaults && folders.value.length === 0) {
        await createDefaultFolders();
      }
    }, (error) => {
      console.error('Error fetching folders:', error);
      handleFirestoreError(error, OperationType.GET, 'folders');
      isLoading.value = false;
    });
  };

  const fetchFilesByFolder = (folderId: string) => {
    isLoading.value = true;
    const q = query(
      collection(db, 'knowledge_files'),
      where('folderId', '==', folderId)
    );

    if (unsubscribeFiles) unsubscribeFiles();

    unsubscribeFiles = onSnapshot(q, (snapshot) => {
      knowledgeFiles.value = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as KnowledgeFile[];
      isLoading.value = false;
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `knowledge_files (folder: ${folderId})`);
      isLoading.value = false;
    });
  };

  const createFolder = async (name: string, parentId: string | null = null, permissions: string[] = []) => {
    const targetDepth = getFolderDepth(parentId);
    if (targetDepth > 3) {
      throw new Error('文件夹层级最大为 3 级');
    }

    const inheritedPermissions = parentId ? getEffectivePermissions(parentId) : [];
    const finalPermissions = Array.from(new Set([...inheritedPermissions, ...permissions]));

    try {
      const newFolder = {
        name,
        parentId,
        ownerId: 'anonymous',
        permissions: finalPermissions,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      const docRef = await addDoc(collection(db, 'folders'), newFolder);
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'folders');
    }
  };

  const updateFolderPermissions = async (folderId: string, permissions: string[]) => {
    try {
      const docRef = doc(db, 'folders', folderId);
      await updateDoc(docRef, { permissions, updatedAt: serverTimestamp() });

      // 子级继承父级权限 (递归更新当前文件夹下的所有子文件夹)
      const children = folders.value.filter(f => f.parentId === folderId);
      for (const child of children) {
        const childAssigned = child.permissions.filter(p => !permissions.includes(p));
        const merged = Array.from(new Set([...permissions, ...childAssigned]));
        await updateFolderPermissions(child.id, merged);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `folders/${folderId}`);
    }
  };

  const uploadFile = async (fileData: Partial<KnowledgeFile>) => {
    try {
      const newFile = {
        ...fileData,
        tags: fileData.tags?.map(tag => tag.trim()).filter(Boolean) || [],
        ownerId: 'anonymous',
        createdAt: serverTimestamp()
      };
      await addDoc(collection(db, 'knowledge_files'), newFile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'knowledge_files');
    }
  };

  const renameFolder = async (folderId: string, name: string) => {
    try {
      const docRef = doc(db, 'folders', folderId);
      await updateDoc(docRef, { name, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `folders/${folderId}`);
    }
  };

  const moveFolder = async (folderId: string, newParentId: string | null) => {
    if (newParentId === folderId) throw new Error('不能移动到自身目录');

    const folder = folders.value.find(f => f.id === folderId);
    if (!folder) return;

    const parentChain = getParentChain(newParentId);
    if (parentChain.some(f => f.id === folderId)) {
      throw new Error('不能移动到子目录');
    }

    const depth = parentChain.length + 1;
    if (depth > 3) {
      throw new Error('目标目录层级不能超过3级');
    }

    try {
      const docRef = doc(db, 'folders', folderId);
      await updateDoc(docRef, { parentId: newParentId, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `folders/${folderId}`);
    }
  };

  const deleteFolder = async (folderId: string) => {
    try {
      const childFolders = folders.value.filter(f => f.parentId === folderId);
      for (const child of childFolders) {
        await deleteFolder(child.id);
      }

      const files = await getDocs(query(collection(db, 'knowledge_files'), where('folderId', '==', folderId)));
      for (const fileDoc of files.docs) {
        await deleteDoc(doc(db, 'knowledge_files', fileDoc.id));
      }

      await deleteDoc(doc(db, 'folders', folderId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `folders/${folderId}`);
    }
  };

  const deleteFile = async (fileId: string) => {
    try {
      await deleteDoc(doc(db, 'knowledge_files', fileId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `knowledge_files/${fileId}`);
    }
  };

  onUnmounted(() => {
    if (unsubscribeFolders) unsubscribeFolders();
    if (unsubscribeFiles) unsubscribeFiles();
  });

  return {
    folders,
    knowledgeFiles,
    isLoading,
    fetchFolders,
    fetchFilesByFolder,
    createFolder,
    renameFolder,
    moveFolder,
    updateFolderPermissions,
    uploadFile,
    deleteFolder,
    deleteFile
  };
});

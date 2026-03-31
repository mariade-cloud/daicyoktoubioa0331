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
  orderBy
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
  ownerId: string;
  createdAt: any;
}

export const useKnowledgeStore = defineStore('knowledge', () => {
  const folders = ref<Folder[]>([]);
  const knowledgeFiles = ref<KnowledgeFile[]>([]);
  const isLoading = ref(false);

  let unsubscribeFolders: (() => void) | null = null;
  let unsubscribeFiles: (() => void) | null = null;

  const fetchFolders = () => {
    console.log('Fetching folders...');
    isLoading.value = true;
    
    // Fetch all folders for now, filtering will be handled by rules and logic
    const q = query(collection(db, 'folders'));

    unsubscribeFolders = onSnapshot(q, (snapshot) => {
      console.log('Folders snapshot:', snapshot.docs.length, 'documents');
      folders.value = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Folder[];
      console.log('Folders loaded:', folders.value);
      isLoading.value = false;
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
    try {
      const newFolder = {
        name,
        parentId,
        ownerId: 'anonymous', // or some default
        permissions,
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
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `folders/${folderId}`);
    }
  };

  const uploadFile = async (fileData: Partial<KnowledgeFile>) => {
    try {
      const newFile = {
        ...fileData,
        ownerId: 'anonymous',
        createdAt: serverTimestamp()
      };
      await addDoc(collection(db, 'knowledge_files'), newFile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'knowledge_files');
    }
  };

  const deleteFolder = async (folderId: string) => {
    try {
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
    updateFolderPermissions,
    uploadFile,
    deleteFolder,
    deleteFile
  };
});

import { defineStore } from 'pinia';
import { ref, onUnmounted } from 'vue';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: 'parsing' | 'outlining' | 'writing' | 'completed';
  progress: number;
  ownerId: string;
  team: string[];
  deadline: string;
  createdAt: any;
  updatedAt: any;
}

export interface Clause {
  id: string;
  projectId: string;
  type: '废标项' | '技术评分项' | '加*项' | '评分标准' | '排他项';
  content: string;
  requirement?: string;
  riskLevel?: 'high' | 'medium' | 'low';
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  assigneeId: string;
  assigneeName: string;
  status: 'todo' | 'doing' | 'reviewing' | 'done';
  deadline: string;
}

export const useProjectStore = defineStore('project', () => {
  const currentProject = ref<Project | null>(null);
  const projects = ref<Project[]>([]);
  const clauses = ref<Clause[]>([]);
  const tasks = ref<Task[]>([]);
  const isLoading = ref(false);

  let unsubscribeProjects: (() => void) | null = null;
  let unsubscribeTasks: (() => void) | null = null;

  const fetchProjects = () => {
    console.log('Fetching projects...');
    isLoading.value = true;
    
    const q = query(collection(db, 'projects'));

    unsubscribeProjects = onSnapshot(q, (snapshot) => {
      console.log('Projects snapshot:', snapshot.docs.length, 'documents');
      projects.value = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Project[];
      console.log('Projects loaded:', projects.value);
      isLoading.value = false;
    }, (error) => {
      console.error('Error fetching projects:', error);
      handleFirestoreError(error, OperationType.GET, 'projects');
      isLoading.value = false;
    });
  };

  const fetchProjectById = async (projectId: string) => {
    isLoading.value = true;
    try {
      const docRef = doc(db, 'projects', projectId);
      onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          currentProject.value = { id: docSnap.id, ...docSnap.data() } as Project;
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `projects/${projectId}`);
      });
      
      // Fetch clauses
      const clausesQ = query(collection(db, 'projects', projectId, 'clauses'));
      onSnapshot(clausesQ, (snap) => {
        clauses.value = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Clause[];
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `projects/${projectId}/clauses`);
      });

      // Fetch tasks
      const tasksQ = query(collection(db, 'projects', projectId, 'tasks'));
      unsubscribeTasks = onSnapshot(tasksQ, (snap) => {
        tasks.value = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Task[];
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `projects/${projectId}/tasks`);
      });

    } finally {
      isLoading.value = false;
    }
  };

  const createTask = async (projectId: string, taskData: Partial<Task>) => {
    try {
      await addDoc(collection(db, 'projects', projectId, 'tasks'), {
        ...taskData,
        projectId,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}/tasks`);
    }
  };

  const updateTaskStatus = async (projectId: string, taskId: string, status: Task['status']) => {
    try {
      const docRef = doc(db, 'projects', projectId, 'tasks', taskId);
      await updateDoc(docRef, { status, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}/tasks/${taskId}`);
    }
  };

  const saveClauses = async (projectId: string, newClauses: Partial<Clause>[]) => {
    try {
      const batch = newClauses.map(c => addDoc(collection(db, 'projects', projectId, 'clauses'), c));
      await Promise.all(batch);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${projectId}/clauses`);
    }
  };

  const clearClauses = async (projectId: string) => {
    // Note: In production, you'd use a batch or a cloud function to delete all docs in the subcollection.
    // For now, we'll just let them accumulate or assume it's a new project flow.
    // Actually, let's just implement a simple delete for the current ones in state if needed.
  };

  const createProject = async (projectData: Partial<Project>) => {
    try {
      const newProject = {
        ...projectData,
        ownerId: 'anonymous',
        team: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        progress: 0,
        status: 'parsing'
      };
      const docRef = await addDoc(collection(db, 'projects'), newProject);
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'projects');
    }
  };

  const updateProject = async (projectId: string, data: Partial<Project>) => {
    try {
      const docRef = doc(db, 'projects', projectId);
      await updateDoc(docRef, {
        ...data,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `projects/${projectId}`);
    }
  };

  onUnmounted(() => {
    if (unsubscribeProjects) unsubscribeProjects();
    if (unsubscribeTasks) unsubscribeTasks();
  });

  return {
    currentProject,
    projects,
    clauses,
    tasks,
    isLoading,
    fetchProjects,
    fetchProjectById,
    createProject,
    updateProject,
    createTask,
    updateTaskStatus,
    saveClauses
  };
});

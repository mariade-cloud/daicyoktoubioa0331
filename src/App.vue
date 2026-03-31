<script setup lang="ts">
import { useRouter, useRoute } from 'vue-router';
import { 
  LayoutDashboard, 
  BookOpen, 
  Settings, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Bell,
  Search,
  User
} from 'lucide-vue-next';
import { cn } from './lib/utils';

const router = useRouter();
const route = useRoute();

const navItems = [
  { name: '项目仪表盘', path: '/', icon: LayoutDashboard },
  { name: '知识库管理', path: '/knowledge-base', icon: BookOpen },
  { name: '系统设置', path: '/settings', icon: Settings },
];
</script>

<template>
  <div class="flex h-screen bg-[#F8F9FE] font-sans selection:bg-indigo-100 selection:text-indigo-900">
    <!-- Sidebar -->
    <aside class="w-64 bg-white border-r border-indigo-50 flex flex-col shadow-2xl shadow-indigo-100/20">
      <div class="p-6 flex items-center gap-3">
        <div class="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
          <Sparkles class="text-white" :size="24" />
        </div>
        <span class="text-xl font-black text-gray-900 tracking-tight">Daicy <span class="text-indigo-600">AI</span></span>
      </div>

      <nav class="flex-1 px-4 py-4 space-y-1">
        <router-link 
          v-for="item in navItems" 
          :key="item.path"
          :to="item.path"
          :class="cn(
            'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200',
            route.path === item.path 
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
              : 'text-gray-500 hover:bg-indigo-50 hover:text-indigo-600'
          )"
        >
          <component :is="item.icon" :size="18" />
          {{ item.name }}
        </router-link>
      </nav>

      <div class="p-4 border-t border-gray-50">
        <div class="flex items-center gap-3 p-3 rounded-xl bg-gray-50 mb-2 overflow-hidden">
          <div class="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold shrink-0">
            U
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-bold text-gray-900 truncate">用户</p>
            <p class="text-[10px] text-gray-400 truncate">anonymous</p>
          </div>
        </div>
      </div>
    </aside>

    <!-- Main Content -->
    <main class="flex-1 flex flex-col min-w-0">
      <!-- Top Header -->
      <header class="h-20 bg-white/80 backdrop-blur-md border-b border-indigo-50 px-8 flex items-center justify-between sticky top-0 z-40">
        <div class="flex items-center gap-4 flex-1 max-w-xl">
          <div class="relative w-full">
            <Search class="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300" :size="18" />
            <input 
              type="text" 
              placeholder="搜索项目、文档或团队成员..."
              class="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
          </div>
        </div>

        <div class="flex items-center gap-6 ml-8">
          <button class="relative p-2 text-gray-400 hover:text-indigo-600 transition-colors">
            <Bell :size="22" />
            <span class="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </button>
          <div class="h-8 w-px bg-gray-100"></div>
          <button 
            @click="router.push('/editor/new')"
            class="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl text-sm font-bold hover:bg-indigo-100 transition-all"
          >
            <PlusCircle :size="18" />
            新建项目
          </button>
        </div>
      </header>

      <div class="flex-1 overflow-y-auto custom-scrollbar">
        <router-view v-slot="{ Component }">
          <transition 
            name="fade" 
            mode="out-in"
          >
            <component :is="Component" />
          </transition>
        </router-view>
      </div>
    </main>
  </div>
</template>

<style>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Global Prose Overrides */
.prose h1 { font-size: 2.25rem; font-weight: 800; margin-top: 2rem; margin-bottom: 1rem; }
.prose h2 { font-size: 1.875rem; font-weight: 700; margin-top: 1.5rem; margin-bottom: 0.75rem; }
.prose h3 { font-size: 1.5rem; font-weight: 600; margin-top: 1.25rem; margin-bottom: 0.5rem; }
.prose p { margin-bottom: 1.25rem; line-height: 1.75; }
.prose ul { list-style-type: disc; padding-left: 1.5rem; margin-bottom: 1.25rem; }
.prose li { margin-bottom: 0.5rem; }

.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #E2E8F0;
  border-radius: 10px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #CBD5E1;
}
</style>

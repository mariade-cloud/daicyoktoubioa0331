<script setup lang="ts">
import { ref } from 'vue';
import { 
  User, 
  Mail, 
  Shield, 
  Bell, 
  Sparkles, 
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2
} from 'lucide-vue-next';

const isSaving = ref(false);
const message = ref<{ type: 'success' | 'error', text: string } | null>(null);

const handleSaveSettings = async () => {
  isSaving.value = true;
  message.value = null;
  
  // Mock save operation
  setTimeout(() => {
    message.value = { type: 'success', text: '设置已保存' };
    isSaving.value = false;
  }, 1000);
};
</script>

<template>
  <div class="p-8 max-w-4xl mx-auto">
    <div class="mb-8">
      <h1 class="text-3xl font-black text-gray-900 tracking-tight">系统设置</h1>
      <p class="text-gray-500 text-sm mt-1 font-medium">管理您的个人资料、账户安全及 AI 偏好设置</p>
    </div>

    <div class="space-y-8">
      <!-- Profile Section -->
      <section class="bg-white rounded-[2.5rem] border border-indigo-50 shadow-sm overflow-hidden">
        <div class="p-8 border-b border-gray-50 flex items-center gap-4">
          <div class="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
            <User :size="24" />
          </div>
          <div>
            <h2 class="text-xl font-bold text-gray-900">个人资料</h2>
            <p class="text-xs text-gray-400 font-medium">设置您的公开显示名称和基本信息</p>
          </div>
        </div>

        <div class="p-8 space-y-6">
          <div v-if="message" :class="[
            'p-4 rounded-2xl flex items-center gap-3 mb-4',
            message.type === 'success' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-red-50 text-red-600 border border-red-100'
          ]">
            <CheckCircle2 v-if="message.type === 'success'" :size="20" />
            <AlertCircle v-else :size="20" />
            <span class="text-sm font-bold">{{ message.text }}</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">系统主题</label>
              <select class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all">
                <option>浅色主题</option>
                <option>深色主题</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">语言设置</label>
              <select class="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all">
                <option>中文</option>
                <option>English</option>
              </select>
            </div>
          </div>

          <div class="pt-4">
            <button 
              @click="handleSaveSettings"
              :disabled="isSaving"
              class="px-8 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
            >
              <Loader2 v-if="isSaving" class="animate-spin" :size="18" />
              <Save v-else :size="18" />
              保存设置
            </button>
          </div>
        </div>
      </section>

      <!-- AI Preferences -->
      <section class="bg-white rounded-[2.5rem] border border-indigo-50 shadow-sm overflow-hidden opacity-60">
        <div class="p-8 border-b border-gray-50 flex items-center gap-4">
          <div class="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
            <Sparkles :size="24" />
          </div>
          <div>
            <h2 class="text-xl font-bold text-gray-900">AI 生成偏好</h2>
            <p class="text-xs text-gray-400 font-medium">自定义 AI 助手的写作风格和响应速度 (即将上线)</p>
          </div>
        </div>
        <div class="p-8">
          <p class="text-sm text-gray-400 italic text-center py-10">更多高级设置正在开发中，敬请期待...</p>
        </div>
      </section>
    </div>
  </div>
</template>

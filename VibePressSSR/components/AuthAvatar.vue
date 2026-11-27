<script setup lang="ts">
import type { AuthUser } from '~/composables/useAuth'

const props = defineProps<{ user: AuthUser }>()
const emit = defineEmits<{ (e: 'logout'): void }>()

const config = useRuntimeConfig()
const adminUrl = computed(() => (config.public as any)?.adminUrl as string | undefined)

const open = ref(false)
const root = ref<HTMLElement | null>(null)
function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

const displayName = computed(() => props.user.nickname || props.user.username)
const avatarUrl = computed(() => props.user.avatar?.url || '')
const letter = computed(() => {
  const ch = (displayName.value || 'U').trim().charAt(0)
  return (ch ? ch.toUpperCase() : 'U') || 'U'
})

const roleLabel = computed(() => {
  const map: Record<string, string> = { admin: '管理员', author: '作者', visitor: '访客' }
  return map[props.user.roles?.[0]] || props.user.roles?.[0] || '访客'
})

const avatarGradients = [
  'linear-gradient(135deg,#667eea,#764ba2)',
  'linear-gradient(135deg,#f093fb,#f5576c)',
  'linear-gradient(135deg,#4facfe,#00f2fe)',
  'linear-gradient(135deg,#43e97b,#38f9d7)',
  'linear-gradient(135deg,#fa709a,#fee140)',
  'linear-gradient(135deg,#30cfd0,#330867)',
  'linear-gradient(135deg,#a18cd1,#fbc2eb)',
]
const avatarStyle = computed(() => {
  const key = displayName.value || 'U'
  let hash = 0
  for (let i = 0; i < key.length; i++) hash = key.charCodeAt(i) + ((hash << 5) - hash)
  return { background: avatarGradients[Math.abs(hash) % avatarGradients.length] }
})
</script>

<template>
  <div ref="root" class="auth-avatar">
    <button class="auth-avatar-btn" :title="displayName" @click="open = !open" aria-label="用户菜单">
      <img v-if="avatarUrl" :src="avatarUrl" :alt="displayName" class="auth-avatar-img" />
      <div v-else class="auth-avatar-ph" :style="avatarStyle">{{ letter }}</div>
    </button>
    <div v-if="open" class="auth-dropdown auth-fade-in" role="menu">
      <div class="auth-dropdown-head">
        <div class="auth-avatar-mini">
          <div :style="avatarStyle">{{ letter }}</div>
        </div>
        <div>
          <div class="auth-dropdown-name">{{ displayName }}</div>
          <span class="auth-dropdown-role">{{ roleLabel }}</span>
        </div>
      </div>
      <NuxtLink to="/profile" class="auth-dropdown-item" @click="open = false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
        个人中心
      </NuxtLink>
      <a
        v-if="adminUrl"
        :href="adminUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="auth-dropdown-item"
        @click="open = false"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3 6 6 .9-4.5 4.4 1 6.2L12 16.8 6.5 19.5l1-6.2L3 8.9 9 8z"></path></svg>
        进入后台
      </a>
      <div class="auth-dropdown-divider"></div>
      <button class="auth-dropdown-item danger" @click="open = false; emit('logout')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
        退出登录
      </button>
    </div>
  </div>
</template>
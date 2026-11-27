<template>
  <AuthShell
    eyebrow="WELCOME BACK"
    title="欢迎回来"
    subtitle="登录后即可评论、留言，同步你的创作足迹"
  >
    <div v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</div>

    <form @submit.prevent="submit">
      <div class="auth-field" :class="{ invalid: errors.account }">
        <label for="account">账号</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          <input
            id="account" v-model.trim="form.account" type="text"
            placeholder="用户名或邮箱" autocomplete="username"
            @input="errors.account = ''"
          />
        </div>
        <div v-if="errors.account" class="auth-field-error">{{ errors.account }}</div>
      </div>

      <div class="auth-field has-icon-right" :class="{ invalid: errors.password }">
        <label for="password">密码</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <input
            id="password" v-model="form.password" :type="showPwd ? 'text' : 'password'"
            placeholder="请输入密码" autocomplete="current-password"
            @input="errors.password = ''"
          />
          <button type="button" class="toggle-visibility" :aria-label="showPwd ? '隐藏密码' : '显示密码'" @click="showPwd = !showPwd">
            <svg v-if="showPwd" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          </button>
        </div>
        <div v-if="errors.password" class="auth-field-error">{{ errors.password }}</div>
      </div>

      <div class="auth-row">
        <label><input type="checkbox" v-model="form.remember" /> 记住我</label>
        <NuxtLink to="/forgot-password" class="auth-link">忘记密码？</NuxtLink>
      </div>

      <button type="submit" class="btn btn-primary btn-block" :disabled="loading" :aria-busy="loading">
        <svg v-if="loading" class="spinner" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
        {{ loading ? '登录中…' : '登 录' }}
      </button>
    </form>

    <p class="auth-switch">
      还没有账号？<NuxtLink :to="registerLink" class="auth-link">立即注册</NuxtLink>
    </p>
  </AuthShell>
</template>

<script setup lang="ts">
useSeoMeta({ title: '登录' })
useNoIndex()

const auth = useAuth()
const toast = useToast()
const route = useRoute()

const form = reactive({ account: '', password: '', remember: true })
const errors = reactive({ account: '', password: '' })
const errorMsg = ref('')
const showPwd = ref(false)
const loading = ref(false)

const redirect = computed(() => {
  const r = route.query.redirect as string
  if (r && r.startsWith('/') && !r.startsWith('//')) return decodeURIComponent(r)
  return '/'
})
const registerLink = computed(() => {
  const r = route.query.redirect as string
  return r ? `/register?redirect=${encodeURIComponent(r)}` : '/register'
})

// 已登录则直接跳走
watch(() => auth.isHydrated.value, (v) => {
  if (v && auth.isLogin.value) navigateTo(redirect.value)
}, { immediate: true })

function validate(): boolean {
  errors.account = form.account ? '' : '请输入账号'
  errors.password = form.password ? '' : '请输入密码'
  return !errors.account && !errors.password
}

async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  errorMsg.value = ''
  try {
    await auth.login(form.account, form.password)
    toast.success('登录成功')
    await navigateTo(redirect.value)
  } catch (e: any) {
    errorMsg.value = e?.message || '登录失败，请重试'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.spinner { animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
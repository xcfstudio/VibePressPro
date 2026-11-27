<template>
  <AuthShell
    eyebrow="JOIN US"
    title="加入 VibePress"
    subtitle="创建账号，开启你的创作与交流之旅"
    v-if="!closed"
  >
    <div v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</div>

    <form @submit.prevent="submit">
      <div class="auth-field" :class="{ invalid: errors.username }">
        <label for="username">用户名</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          <input id="username" v-model.trim="form.username" type="text" placeholder="3-32 位字符" maxlength="32" autocomplete="username" @input="errors.username = ''" />
        </div>
        <div v-if="errors.username" class="auth-field-error">{{ errors.username }}</div>
      </div>

      <div class="auth-field has-icon-right" :class="{ invalid: errors.password }">
        <label for="password">密码</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <input id="password" v-model="form.password" :type="showPwd ? 'text' : 'password'" placeholder="至少 6 位" autocomplete="new-password" @input="errors.password = ''" />
          <button type="button" class="toggle-visibility" :aria-label="showPwd ? '隐藏密码' : '显示密码'" @click="showPwd = !showPwd">
            <svg v-if="showPwd" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          </button>
        </div>
        <div v-if="errors.password" class="auth-field-error">{{ errors.password }}</div>
      </div>

      <div v-if="form.password" class="auth-strength" :class="strength.level">
        <div class="auth-strength-bar"><i></i><i></i><i></i></div>
        <span class="auth-strength-text">{{ strength.label }}</span>
      </div>

      <div class="auth-field has-icon-right" :class="{ invalid: errors.confirm }">
        <label for="confirm">确认密码</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12l2 2 4-4"></path><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <input id="confirm" v-model="form.confirm" :type="showConfirm ? 'text' : 'password'" placeholder="再次输入密码" autocomplete="new-password" @input="errors.confirm = ''" />
          <button type="button" class="toggle-visibility" :aria-label="showConfirm ? '隐藏密码' : '显示密码'" @click="showConfirm = !showConfirm">
            <svg v-if="showConfirm" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          </button>
        </div>
        <div v-if="errors.confirm" class="auth-field-error">{{ errors.confirm }}</div>
      </div>

      <div class="auth-field">
        <label for="email">邮箱 <span style="color:var(--text-muted);font-weight:400">（选填，用于找回密码）</span></label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
          <input id="email" v-model.trim="form.email" type="email" placeholder="name@example.com" maxlength="128" autocomplete="email" />
        </div>
      </div>

      <div class="auth-field">
        <label for="nickname">昵称 <span style="color:var(--text-muted);font-weight:400">（选填）</span></label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          <input id="nickname" v-model.trim="form.nickname" type="text" placeholder="展示名称" maxlength="64" autocomplete="nickname" />
        </div>
      </div>

      <button type="submit" class="btn btn-primary btn-block" :disabled="loading" :aria-busy="loading" style="margin-top:4px">
        <svg v-if="loading" class="spinner" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
        {{ loading ? '注册中…' : '注 册' }}
      </button>
    </form>

    <p class="auth-switch">
      已有账号？<NuxtLink :to="loginLink" class="auth-link">去登录</NuxtLink>
    </p>
  </AuthShell>

  <div v-else class="auth-shell">
    <div class="auth-card-wrap single">
      <div class="auth-form-panel auth-closed">
        <div class="auth-closed-icon">🔒</div>
        <h1 class="auth-title" style="font-size:24px">注册已关闭</h1>
        <p class="auth-subtitle">站点暂未开放新用户注册，请稍后再试或联系管理员。</p>
        <NuxtLink to="/" class="btn btn-primary" style="align-self:center">返回首页</NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({ title: '注册' })
useNoIndex()

const auth = useAuth()
const toast = useToast()
const route = useRoute()
const api = usePublicApi()

const form = reactive({ username: '', password: '', confirm: '', email: '', nickname: '' })
const errors = reactive({ username: '', password: '', confirm: '' })
const errorMsg = ref('')
const closed = ref(false)
const showPwd = ref(false)
const showConfirm = ref(false)
const loading = ref(false)

// 复用 app.vue 同 key 的站点配置缓存（Nuxt 同 key 去重，仅请求一次）；注册关闭时直接展示关闭态
const { data: siteSetting } = useAsyncData('site-setting', () => api.get('/setting/public'))
watchEffect(() => {
  const v = (siteSetting.value as any)?.['user.allowRegister']
  if (v === false || v === 'false' || v === 0 || v === '0') closed.value = true
})

const redirect = computed(() => {
  const r = route.query.redirect as string
  if (r && r.startsWith('/') && !r.startsWith('//')) return decodeURIComponent(r)
  return '/'
})
const loginLink = computed(() => {
  const r = route.query.redirect as string
  return r ? `/login?redirect=${encodeURIComponent(r)}` : '/login'
})

watch(() => auth.isHydrated.value, (v) => {
  if (v && auth.isLogin.value) navigateTo(redirect.value)
}, { immediate: true })

const strength = computed(() => {
  const p = form.password
  if (!p) return { level: '', label: '' }
  let types = 0
  if (/[a-z]/.test(p)) types++
  if (/[A-Z]/.test(p)) types++
  if (/[0-9]/.test(p)) types++
  if (/[^a-zA-Z0-9]/.test(p)) types++
  if (p.length < 6 || types <= 1) return { level: 'weak', label: '弱' }
  if (p.length >= 8 && types >= 3) return { level: 'strong', label: '强' }
  return { level: 'medium', label: '中' }
})

function validate(): boolean {
  let ok = true
  if (!form.username || form.username.length < 3) { errors.username = '用户名至少 3 位'; ok = false }
  else if (form.username.length > 32) { errors.username = '用户名最多 32 位'; ok = false }
  if (!form.password) { errors.password = '请输入密码'; ok = false }
  else if (form.password.length < 6) { errors.password = '密码至少 6 位'; ok = false }
  if (!form.confirm) { errors.confirm = '请再次输入密码'; ok = false }
  else if (form.confirm !== form.password) { errors.confirm = '两次输入的密码不一致'; ok = false }
  return ok
}

async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  errorMsg.value = ''
  try {
    await auth.register({
      username: form.username,
      password: form.password,
      email: form.email || undefined,
      nickname: form.nickname || undefined,
    })
    toast.success('注册成功，已自动登录')
    await navigateTo(redirect.value)
  } catch (e: any) {
    const msg = e?.message || '注册失败，请重试'
    if (/关闭|未开放|不允许/.test(msg)) {
      closed.value = true
    } else {
      errorMsg.value = msg
    }
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.spinner { animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
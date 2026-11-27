<template>
  <AuthShell
    eyebrow="RESET PASSWORD"
    title="找回密码"
    subtitle="通过邮箱验证码重置你的登录密码"
    v-if="!done"
  >
    <div v-if="errorMsg" class="auth-error" role="alert">{{ errorMsg }}</div>
    <div v-if="successMsg" class="auth-success" role="status">{{ successMsg }}</div>

    <form @submit.prevent="submit">
      <div class="auth-field" :class="{ invalid: errors.email }">
        <label for="email">邮箱</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
          <input id="email" v-model.trim="form.email" type="email" placeholder="注册时填写的邮箱" autocomplete="email" @input="errors.email = ''" />
        </div>
        <div v-if="errors.email" class="auth-field-error">{{ errors.email }}</div>
      </div>

      <div class="auth-field" :class="{ invalid: errors.code }">
        <label for="code">验证码</label>
        <div class="input-wrap has-suffix">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
          <input id="code" v-model.trim="form.code" type="text" placeholder="6 位验证码" maxlength="6" autocomplete="one-time-code" inputmode="numeric" @input="errors.code = ''" />
          <button type="button" class="input-suffix-btn" :disabled="!canSend || sending" @click="sendCode">
            <svg v-if="sending" class="spinner" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
            {{ sending ? '发送中' : countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
          </button>
        </div>
        <div v-if="errors.code" class="auth-field-error">{{ errors.code }}</div>
      </div>

      <div class="auth-field has-icon-right" :class="{ invalid: errors.newPassword }">
        <label for="newPassword">新密码</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <input id="newPassword" v-model="form.newPassword" :type="showPwd ? 'text' : 'password'" placeholder="至少 6 位" autocomplete="new-password" @input="errors.newPassword = ''" />
          <button type="button" class="toggle-visibility" :aria-label="showPwd ? '隐藏密码' : '显示密码'" @click="showPwd = !showPwd">
            <svg v-if="showPwd" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
            <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          </button>
        </div>
        <div v-if="errors.newPassword" class="auth-field-error">{{ errors.newPassword }}</div>
      </div>

      <div class="auth-field" :class="{ invalid: errors.confirm }">
        <label for="confirm">确认新密码</label>
        <div class="input-wrap">
          <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 12l2 2 4-4"></path><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <input id="confirm" v-model="form.confirm" :type="showPwd ? 'text' : 'password'" placeholder="再次输入新密码" autocomplete="new-password" @input="errors.confirm = ''" />
        </div>
        <div v-if="errors.confirm" class="auth-field-error">{{ errors.confirm }}</div>
      </div>

      <button type="submit" class="btn btn-primary btn-block" :disabled="loading" :aria-busy="loading" style="margin-top:4px">
        <svg v-if="loading" class="spinner" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
        {{ loading ? '提交中…' : '重置密码' }}
      </button>
    </form>

    <p class="auth-switch">
      想起密码了？<NuxtLink to="/login" class="auth-link">返回登录</NuxtLink>
    </p>
  </AuthShell>

  <div v-else class="auth-shell">
    <div class="auth-card-wrap">
      <div class="auth-form-panel auth-closed">
        <div class="auth-closed-icon">✓</div>
        <h1 class="auth-title" style="font-size:24px">密码已重置</h1>
        <p class="auth-subtitle">请使用新密码重新登录。</p>
        <NuxtLink to="/login" class="btn btn-primary" style="align-self:center">去登录</NuxtLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({ title: '找回密码' })
useNoIndex()

const api = usePublicApi()
const toast = useToast()

const form = reactive({ email: '', code: '', newPassword: '', confirm: '' })
const errors = reactive({ email: '', code: '', newPassword: '', confirm: '' })
const errorMsg = ref('')
const successMsg = ref('')
const done = ref(false)
const showPwd = ref(false)
const loading = ref(false)
const sending = ref(false)
const countdown = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

const canSend = computed(() => /^\S+@\S+\.\S+$/.test(form.email))

function startCountdown() {
  countdown.value = 60
  timer = setInterval(() => {
    countdown.value--
    if (countdown.value <= 0 && timer) { clearInterval(timer); timer = null }
  }, 1000)
}
onUnmounted(() => { if (timer) clearInterval(timer) })

async function sendCode() {
  if (!canSend.value || sending.value || countdown.value > 0) return
  sending.value = true
  errorMsg.value = ''
  try {
    const res = await api.post('/auth/captcha/email', { email: form.email })
    successMsg.value = res?.message || '验证码已发送，请查收邮箱'
    startCountdown()
  } catch (e: any) {
    errorMsg.value = e?.message || '发送失败，请稍后重试'
  } finally {
    sending.value = false
  }
}

function validate(): boolean {
  let ok = true
  if (!canSend.value) { errors.email = '请输入有效的邮箱'; ok = false }
  if (!/^\d{4,8}$/.test(form.code)) { errors.code = '请输入收到的验证码'; ok = false }
  if (!form.newPassword) { errors.newPassword = '请输入新密码'; ok = false }
  else if (form.newPassword.length < 6) { errors.newPassword = '密码至少 6 位'; ok = false }
  if (!form.confirm) { errors.confirm = '请再次输入新密码'; ok = false }
  else if (form.confirm !== form.newPassword) { errors.confirm = '两次输入的密码不一致'; ok = false }
  return ok
}

async function submit() {
  if (loading.value || !validate()) return
  loading.value = true
  errorMsg.value = ''
  try {
    await api.post('/auth/password/reset', {
      email: form.email, code: form.code, newPassword: form.newPassword,
    })
    toast.success('密码重置成功')
    done.value = true
  } catch (e: any) {
    errorMsg.value = e?.message || '重置失败，请确认验证码是否正确'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.spinner { animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.input-wrap.has-suffix .input-suffix-btn { padding-left: 10px; padding-right: 10px; font-size: 12px; color: var(--primary); white-space: nowrap; background: transparent; border: 0; cursor: pointer; border-left: 1px solid var(--border); align-self: stretch; }
.input-wrap.has-suffix .input-suffix-btn:disabled { color: var(--text-muted); cursor: not-allowed; }
</style>
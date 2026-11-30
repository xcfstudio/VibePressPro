<template>
  <div class="container section">
    <header class="profile-head">
      <div class="page-title">个人中心</div>
      <p class="page-subtitle">管理你的账号资料与登录安全</p>
    </header>

    <div v-if="!auth.isHydrated.value || !auth.user.value" class="profile-loading">
      <svg class="spinner" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
      <span>加载中…</span>
    </div>

    <div v-else class="profile-grid">
      <section class="profile-card">
        <div class="profile-card-head">
          <div class="profile-avatar">
            <img v-if="avatarUrl" :src="avatarUrl" :alt="displayName" class="profile-avatar-img" />
            <div v-else class="profile-avatar-ph" :style="avatarStyle">{{ letter }}</div>
          </div>
          <div class="profile-id">
            <div class="profile-name">{{ displayName }}</div>
            <div class="profile-handle">@{{ authUser?.username }}</div>
            <div class="profile-badges">
              <span v-for="r in (authUser?.roles || [])" :key="r" class="profile-badge">{{ roleLabel(r) }}</span>
            </div>
          </div>
        </div>

        <div class="profile-meta">
          <div class="profile-meta-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
            <span>{{ authUser?.email || '未绑定邮箱' }}</span>
          </div>
        </div>

        <form class="profile-form" @submit.prevent="saveProfile">
          <div class="auth-field" :class="{ invalid: errors.nickname }">
            <label for="nickname">昵称</label>
            <div class="input-wrap">
              <input id="nickname" v-model.trim="form.nickname" type="text" maxlength="24" placeholder="给自己起个名字" @input="errors.nickname = ''" />
            </div>
            <div v-if="errors.nickname" class="auth-field-error">{{ errors.nickname }}</div>
          </div>

          <div class="auth-field" :class="{ invalid: errors.bio }">
            <label for="bio">个人简介</label>
            <div class="input-wrap">
              <textarea id="bio" v-model="form.bio" rows="3" maxlength="120" placeholder="介绍一下自己吧" @input="errors.bio = ''"></textarea>
            </div>
            <div class="auth-field-hint">{{ (form.bio || '').length }}/120</div>
            <div v-if="errors.bio" class="auth-field-error">{{ errors.bio }}</div>
          </div>

          <button type="submit" class="btn btn-primary" :disabled="savingProfile" :aria-busy="savingProfile">
            <svg v-if="savingProfile" class="spinner" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
            {{ savingProfile ? '保存中…' : '保存资料' }}
          </button>
        </form>
      </section>

      <section class="profile-card">
        <div class="profile-card-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
          <span>修改密码</span>
        </div>

        <form class="profile-form" @submit.prevent="changePassword">
          <div class="auth-field" :class="{ invalid: pwErrors.old }">
            <label for="old-pwd">原密码</label>
            <div class="input-wrap">
              <input id="old-pwd" v-model="pwForm.old" type="password" autocomplete="current-password" placeholder="请输入原密码" @input="pwErrors.old = ''" />
            </div>
            <div v-if="pwErrors.old" class="auth-field-error">{{ pwErrors.old }}</div>
          </div>

          <div class="auth-field" :class="{ invalid: pwErrors.next }">
            <label for="new-pwd">新密码</label>
            <div class="input-wrap">
              <input id="new-pwd" v-model="pwForm.next" type="password" autocomplete="new-password" placeholder="至少 6 位" @input="pwErrors.next = ''" />
            </div>
            <div v-if="pwErrors.next" class="auth-field-error">{{ pwErrors.next }}</div>
          </div>

          <div class="auth-field" :class="{ invalid: pwErrors.confirm }">
            <label for="confirm-pwd">确认新密码</label>
            <div class="input-wrap">
              <input id="confirm-pwd" v-model="pwForm.confirm" type="password" autocomplete="new-password" placeholder="再次输入新密码" @input="pwErrors.confirm = ''" />
            </div>
            <div v-if="pwErrors.confirm" class="auth-field-error">{{ pwErrors.confirm }}</div>
          </div>

          <button type="submit" class="btn btn-primary" :disabled="changingPw" :aria-busy="changingPw">
            <svg v-if="changingPw" class="spinner" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"></path></svg>
            {{ changingPw ? '提交中…' : '更新密码' }}
          </button>
          <p class="profile-form-note">修改成功后，其他设备上的登录状态将被注销，需要重新登录。</p>
        </form>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
useSeoMeta({ title: '个人中心' })
useNoIndex()

const auth = useAuth()
const toast = useToast()
const route = useRoute()

watch(
  () => auth.isHydrated.value,
  (h) => {
    if (h && !auth.isLogin.value) {
      navigateTo(`/login?redirect=${encodeURIComponent(route.fullPath)}`)
    }
  },
  { immediate: true },
)

const authUser = computed(() => auth.user.value)
const displayName = computed(() => authUser.value?.nickname || authUser.value?.username || '')
const avatarUrl = computed(() => auth.user.value?.avatar?.url || '')
const letter = computed(() => {
  const ch = firstChar(displayName.value, 'U')
  return ch.toUpperCase() || ch
})
const roleMap: Record<string, string> = { admin: '管理员', author: '作者', visitor: '访客' }
function roleLabel(code: string) { return roleMap[code] || code }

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

const form = reactive({ nickname: '', bio: '' })
const errors = reactive({ nickname: '', bio: '' })
const savingProfile = ref(false)
watch(
  () => auth.user.value,
  (u) => {
    if (u) {
      form.nickname = u.nickname || ''
      form.bio = u.bio || ''
    }
  },
  { immediate: true },
)

async function saveProfile() {
  if (savingProfile.value) return
  errors.nickname = form.nickname ? '' : '昵称不能为空'
  if (errors.nickname) return
  savingProfile.value = true
  try {
    await auth.put('/user', { nickname: form.nickname, bio: form.bio })
    await auth.fetchSession()
    toast.success('资料已更新')
  } catch (e: any) {
    toast.error(e?.message || '保存失败，请重试')
  } finally {
    savingProfile.value = false
  }
}

const pwForm = reactive({ old: '', next: '', confirm: '' })
const pwErrors = reactive({ old: '', next: '', confirm: '' })
const changingPw = ref(false)

async function changePassword() {
  if (changingPw.value) return
  pwErrors.old = pwForm.old ? '' : '请输入原密码'
  pwErrors.next = !pwForm.next ? '请输入新密码' : pwForm.next.length < 6 ? '新密码至少 6 位' : ''
  pwErrors.confirm = pwForm.confirm !== pwForm.next ? '两次输入的新密码不一致' : ''
  if (pwErrors.old || pwErrors.next || pwErrors.confirm) return
  changingPw.value = true
  try {
    await auth.put('/auth/password', { oldPassword: pwForm.old, newPassword: pwForm.next })
    toast.success('密码已更新')
    pwForm.old = ''
    pwForm.next = ''
    pwForm.confirm = ''
  } catch (e: any) {
    toast.error(e?.message || '修改失败，请重试')
  } finally {
    changingPw.value = false
  }
}
</script>

<style scoped>
.profile-head { margin-bottom: 28px; }
.profile-loading {
  display: flex; align-items: center; justify-content: center; gap: 12px;
  padding: 80px 0; color: var(--text-light); font-size: 15px;
}
.profile-grid {
  display: grid; grid-template-columns: 1.2fr 1fr; gap: 24px; align-items: start;
}
.profile-card {
  background: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-lg);
  padding: 28px; box-shadow: var(--shadow-sm);
}
.profile-card-head { display: flex; align-items: center; gap: 18px; margin-bottom: 22px; }
.profile-avatar { width: 64px; height: 64px; flex-shrink: 0; }
.profile-avatar-img { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; }
.profile-avatar-ph {
  width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  color: #fff; font-size: 26px; font-weight: 700;
}
.profile-name { font-size: 20px; font-weight: 800; letter-spacing: -0.3px; }
.profile-handle { color: var(--text-light); font-size: 13px; margin-top: 2px; }
.profile-badges { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
.profile-badge {
  font-size: 11px; font-weight: 700; padding: 2px 10px; border-radius: 999px;
  background: var(--primary-soft); color: var(--primary);
}
.profile-meta {
  display: flex; flex-direction: column; gap: 10px; padding: 14px 16px;
  background: var(--bg-soft); border-radius: var(--radius); margin-bottom: 22px;
}
.profile-meta-item { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--text-light); }
.profile-meta-item svg { width: 16px; height: 16px; flex-shrink: 0; }
.profile-card-title {
  display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 700;
  margin-bottom: 18px;
}
.profile-card-title svg { width: 20px; height: 20px; color: var(--primary); }
.profile-form { display: flex; flex-direction: column; gap: 4px; }
.profile-form .btn { align-self: flex-start; margin-top: 6px; }
.profile-form-note { margin: 12px 0 0; font-size: 12px; color: var(--text-muted); line-height: 1.6; }
.auth-field-hint { font-size: 11px; color: var(--text-muted); text-align: right; margin-top: 4px; }
.auth-field textarea {
  width: 100%; border: none; outline: none; background: transparent; font: inherit;
  color: var(--text); resize: vertical; padding: 10px 12px; min-height: 72px;
}
@media (max-width: 768px) {
  .profile-grid { grid-template-columns: 1fr; }
  .profile-card { padding: 20px; }
}
</style>
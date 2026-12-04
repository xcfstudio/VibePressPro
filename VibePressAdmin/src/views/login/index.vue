<template>
  <div class="login-page" :style="loginBgStyle">
    <div class="login-card">
      <div class="brand">
        <img class="brand-logo" src="/favicon.svg" alt="VibePressPro" />
        <h1>VibePressPro</h1>
        <p>站点管理后台</p>
      </div>
      <el-tabs v-if="totpEnabled" v-model="activeTab" class="login-tabs">
        <el-tab-pane label="令牌动态码" name="totp" />
        <el-tab-pane label="账号密码登录" name="password" />
      </el-tabs>

      <!-- TOTP 动态码登录（开启 TOTP 时优先显示） -->
      <el-form v-show="totpEnabled && activeTab === 'totp'" size="large" @submit.prevent>
        <div class="otp-field">
          <div class="otp-meta">
            <span class="otp-meta-hint">请输入动态码</span>
            <span class="otp-meta-countdown" :class="{ urgent: remainSeconds <= 10 }">{{ remainSeconds }}s 后刷新</span>
          </div>
          <div class="otp-wrap">
            <div class="otp-cells">
              <div
                v-for="i in 6"
                :key="i"
                class="otp-cell"
                :class="{ active: activeOtpIndex === i - 1, urgent: remainSeconds <= 10 }"
                @click="focusOtp"
              >{{ otpCode[i - 1] || '' }}</div>
            </div>
            <input
              ref="otpInputRef"
              v-model="otpCode"
              class="otp-input"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              :readonly="totpLoading"
              @keyup.enter="onTotpSubmit"
            />
          </div>
          <div v-if="totpLoading" class="otp-loading">验证中…</div>
        </div>
        <div class="totp-tip">该通道仅绑定唯一超管账号</div>
      </el-form>

      <!-- 账号密码登录 -->
      <el-form v-show="!totpEnabled || activeTab === 'password'" ref="formRef" :model="form" :rules="rules" size="large" @submit.prevent @keyup.enter="onSubmit">
        <el-form-item prop="account">
          <el-input v-model="form.account" placeholder="用户名 / 邮箱" :prefix-icon="User" />
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" type="password" placeholder="密码" :prefix-icon="Lock" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="submit-btn" :loading="loading" @click="onSubmit">登录</el-button>
        </el-form-item>
      </el-form>

      <div class="footer-tip">默认测试账号请查看服务端 .env 环境变量</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { User, Lock } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { authApi, settingApi } from '@/api'

const TOTP_PERIOD = 30

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const formRef = ref()
const loading = ref(false)
const totpLoading = ref(false)
const totpEnabled = ref(false)
const activeTab = ref('password')
const remainSeconds = ref(TOTP_PERIOD)
const loginBg = ref('')
let timer: ReturnType<typeof setInterval> | null = null

const loginBgStyle = computed(() =>
  loginBg.value
    ? { backgroundImage: `url(${loginBg.value})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : {}
)

const form = reactive({ account: '', password: '' })
const rules = {
  account: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const otpCode = ref('')
const otpInputRef = ref<HTMLInputElement>()
const activeOtpIndex = computed(() => Math.min(otpCode.value.length, 5))
watch(otpCode, (v) => {
  const clean = v.replace(/\D/g, '').slice(0, 6)
  if (clean !== v) otpCode.value = clean
  if (clean.length === 6 && !totpLoading.value) onTotpSubmit()
})
watch(activeTab, (v) => { if (v === 'totp') focusOtp() })
function focusOtp() {
  nextTick(() => otpInputRef.value?.focus())
}

function updateRemain() {
  const now = Math.floor(Date.now() / 1000)
  remainSeconds.value = TOTP_PERIOD - (now % TOTP_PERIOD)
}

onMounted(async () => {
  updateRemain()
  timer = setInterval(updateRemain, 1000)
  if (sessionStorage.getItem('vp_pwd_changed') === '1') {
    sessionStorage.removeItem('vp_pwd_changed')
    ElMessage.success('密码修改成功，请使用新密码登录')
  }
  try {
    const [totpRes, pubRes]: any[] = await Promise.all([
      authApi.totpStatus().catch(() => null),
      settingApi.publicConfig().catch(() => null),
    ])
    totpEnabled.value = !!totpRes?.enabled
    activeTab.value = totpEnabled.value ? 'totp' : 'password'
    const bg = pubRes?.['admin.loginBg']
    loginBg.value = typeof bg === 'string' ? bg : ''
  } catch {
    totpEnabled.value = false
    activeTab.value = 'password'
    loginBg.value = ''
  }
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

async function onSubmit() {
  await formRef.value?.validate()
  loading.value = true
  try {
    await userStore.login(form.account, form.password)
    ElMessage.success('登录成功')
    router.push((route.query.redirect as string) || '/')
  } catch (e: any) {
    ElMessage.error(e?.msg || e?.response?.data?.msg || '登录失败')
  } finally {
    loading.value = false
  }
}

async function onTotpSubmit() {
  if (totpLoading.value) return
  if (otpCode.value.length !== 6) {
    ElMessage.warning('请输入 6 位动态码')
    focusOtp()
    return
  }
  totpLoading.value = true
  try {
    await userStore.totpLogin(otpCode.value)
    ElMessage.success('登录成功')
    router.push((route.query.redirect as string) || '/')
  } catch (e: any) {
    ElMessage.error(e?.msg || e?.response?.data?.msg || '登录失败')
    otpCode.value = ''
    focusOtp()
  } finally {
    totpLoading.value = false
  }
}
</script>

<style scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  overflow: hidden;
}
.login-page::before,
.login-page::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  filter: blur(80px);
  opacity: 0.5;
  z-index: 0;
  pointer-events: none;
}
.login-page::before {
  width: 420px;
  height: 420px;
  background: radial-gradient(circle, #a78bfa 0%, transparent 70%);
  top: -130px;
  left: -110px;
}
.login-page::after {
  width: 480px;
  height: 480px;
  background: radial-gradient(circle, #60a5fa 0%, transparent 70%);
  bottom: -170px;
  right: -130px;
}
.login-card {
  position: relative;
  z-index: 1;
  width: 400px;
  padding: 40px;
  border-radius: 20px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.48) 100%);
  border: 1px solid rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(22px) saturate(180%);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65), 0 20px 60px rgba(31, 38, 135, 0.35);
}
.brand { text-align: center; margin-bottom: 32px; }
.brand-logo { width: 56px; height: 56px; margin: 0 auto 12px; display: block; }
.brand h1 { margin: 0; font-size: 24px; color: #1f2937; }
.brand p { margin: 6px 0 0; color: #6b7280; font-size: 14px; }
.login-tabs { margin-bottom: 8px; }
.submit-btn { width: 100%; }
.totp-tip { text-align: center; color: #6b7280; font-size: 12px; margin-top: 14px; }
.otp-field { margin: 25px 0 60px; }
.otp-meta { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.otp-meta-hint { font-size: 13px; color: #6b7280; }
.otp-meta-countdown { font-size: 13px; color: #667eea; font-variant-numeric: tabular-nums; transition: color 0.3s; }
.otp-meta-countdown.urgent { color: #f56c6c; }
.otp-wrap { position: relative; }
.otp-cells { display: flex; gap: 10px; }
.otp-cell {
  flex: 1; aspect-ratio: 1 / 1;
  display: flex; align-items: center; justify-content: center;
  font-size: 24px; font-weight: 600; color: #1f2937;
  background: rgba(255, 255, 255, 0.7);
  border: 2px solid #d1d5db;
  border-radius: 10px;
  font-variant-numeric: tabular-nums;
  transition: border-color 0.2s, box-shadow 0.2s;
}
.otp-cell.active { border-color: #667eea; }
.otp-cell.active.urgent {
  border-color: #f56c6c;
  animation: otp-pulse 1.2s ease-in-out infinite;
}
@keyframes otp-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(245, 108, 108, 0.45); }
  50% { box-shadow: 0 0 0 6px rgba(245, 108, 108, 0); }
}
.otp-input {
  position: absolute; inset: 0; width: 100%; height: 100%;
  opacity: 0; border: none; background: transparent; cursor: text; z-index: 2;
}
.otp-loading { text-align: center; color: #667eea; font-size: 12px; margin-top: 8px; }
.footer-tip { text-align: center; color: #6b7280; font-size: 12px; margin-top: 8px; }
.login-card :deep(.el-input__wrapper) {
  background: rgba(255, 255, 255, 0.65);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.6) inset;
  transition: box-shadow 0.2s;
}
.login-card :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px var(--el-color-primary) inset;
}
</style>
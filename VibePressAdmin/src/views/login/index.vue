<template>
  <div class="login-page" :style="loginBgStyle">
    <div class="login-card">
      <div class="brand">
        <img class="brand-logo" src="/favicon.svg" alt="VibePressPro" />
        <h1>VibePressPro</h1>
        <p>站点管理后台</p>
      </div>
      <el-tabs v-if="totpEnabled" v-model="activeTab" class="login-tabs">
        <el-tab-pane label="U 盾动态码" name="totp" />
        <el-tab-pane label="账号密码登录" name="password" />
      </el-tabs>

      <!-- TOTP 动态码登录（开启 TOTP 时优先显示） -->
      <el-form v-show="totpEnabled && activeTab === 'totp'" ref="totpFormRef" :model="totpForm" :rules="totpRules" size="large" @submit.prevent @keyup.enter="onTotpSubmit">
        <div class="totp-countdown">
          <div class="countdown-label">
            <span>动态码刷新倒计时</span>
            <span class="countdown-num">{{ remainSeconds }}s</span>
          </div>
          <div class="countdown-bar">
            <div class="countdown-fill" :class="{ low: remainSeconds <= 10 }" :style="{ width: progressPercent + '%' }"></div>
          </div>
        </div>
        <el-form-item prop="code">
          <el-input
            v-model="totpForm.code"
            placeholder="请输入 U 盾上的 6 位动态码"
            :prefix-icon="Key"
            maxlength="6"
            show-word-limit
            inputmode="numeric"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" class="submit-btn" :loading="totpLoading" @click="onTotpSubmit">动态码登录</el-button>
        </el-form-item>
        <div class="totp-tip">该通道仅绑定唯一超管账号，动态码每 60 秒刷新一次</div>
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

      <div class="footer-tip">默认测试账号请查看服务端 .env.development</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { User, Lock, Key } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { authApi, settingApi } from '@/api'

const TOTP_PERIOD = 60

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()
const formRef = ref()
const totpFormRef = ref()
const loading = ref(false)
const totpLoading = ref(false)
const totpEnabled = ref(false)
const activeTab = ref('password')
const remainSeconds = ref(TOTP_PERIOD)
const loginBg = ref('')
let timer: ReturnType<typeof setInterval> | null = null

const progressPercent = computed(() => (remainSeconds.value / TOTP_PERIOD) * 100)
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

const totpForm = reactive({ code: '' })
const totpRules = {
  code: [
    { required: true, message: '请输入 6 位动态码', trigger: 'blur' },
    { pattern: /^\d{6}$/, message: '动态码为 6 位数字', trigger: 'blur' },
  ],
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
  await totpFormRef.value?.validate()
  totpLoading.value = true
  try {
    await userStore.totpLogin(totpForm.code)
    ElMessage.success('登录成功')
    router.push((route.query.redirect as string) || '/')
  } catch (e: any) {
    ElMessage.error(e?.msg || e?.response?.data?.msg || '登录失败')
  } finally {
    totpLoading.value = false
  }
}
</script>

<style scoped>
.login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg,#667eea 0%,#764ba2 100%); }
.login-card { width: 400px; background: #fff; border-radius: 16px; padding: 40px; box-shadow: 0 20px 60px rgba(0,0,0,.2); }
.brand { text-align: center; margin-bottom: 32px; }
.brand-logo { width: 56px; height: 56px; margin: 0 auto 12px; display: block; }
.brand h1 { margin: 0; font-size: 24px; }
.brand p { margin: 6px 0 0; color: #9ca3af; font-size: 14px; }
.login-tabs { margin-bottom: 8px; }
.submit-btn { width: 100%; }
.totp-tip { text-align: center; color: #9ca3af; font-size: 12px; margin-top: -4px; }
.totp-countdown { margin-bottom: 20px; padding: 12px 14px; background: #f5f7fa; border-radius: 10px; border: 1px solid #ebeef5; }
.countdown-label { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 13px; color: #606266; }
.countdown-num { font-family: 'Courier New', monospace; font-size: 15px; font-weight: 600; color: #667eea; font-variant-numeric: tabular-nums; }
.countdown-bar { height: 6px; background: #e4e7ed; border-radius: 3px; overflow: hidden; }
.countdown-fill { height: 100%; background: linear-gradient(90deg, #667eea, #764ba2); border-radius: 3px; transition: width 1s linear; }
.countdown-fill.low { background: linear-gradient(90deg, #f56c6c, #e6473d); }
.footer-tip { text-align: center; color: #9ca3af; font-size: 12px; margin-top: 8px; }
</style>
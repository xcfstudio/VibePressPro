<template>
  <div v-if="accessState === 'denied'" class="forbidden-page">
    <div class="forbidden-card">
      <el-icon class="forbidden-icon"><Warning /></el-icon>
      <h2>非法登录</h2>
      <p>当前账号无管理后台访问权限，请联系管理员。</p>
      <el-button type="primary" @click="onLogout">退出登录</el-button>
    </div>
  </div>
  <div v-else-if="accessState === 'loading'" class="forbidden-page">
    <div class="forbidden-card">
      <el-icon class="forbidden-icon is-loading"><Loading /></el-icon>
      <p>正在校验登录状态…</p>
    </div>
  </div>
  <el-container v-else class="layout">
    <el-aside :width="isCollapse ? '64px' : '220px'" class="aside">
      <div class="logo" @click="$router.push('/')">
        <span v-if="!isCollapse">VibePressPro</span>
        <span v-else>V</span>
      </div>
      <el-menu
        :default-active="$route.path"
        :default-openeds="defaultOpeneds"
        :collapse="isCollapse"
        :collapse-transition="false"
        :router="true"
        background-color="#111827"
        text-color="#9ca3af"
        active-text-color="#fff"
      >
        <template v-for="group in groupedMenus" :key="group.key">
          <el-menu-item v-if="group.children.length === 1" :index="'/' + group.children[0].path">
            <el-icon><component :is="group.children[0].meta?.icon" /></el-icon>
            <span>{{ group.children[0].meta?.title }}</span>
          </el-menu-item>
          <el-sub-menu v-else :index="group.key">
            <template #title>
              <el-icon><component :is="group.icon" /></el-icon>
              <span>{{ group.title }}</span>
            </template>
            <el-menu-item v-for="item in group.children" :key="item.path" :index="'/' + item.path">
              <el-icon><component :is="item.meta?.icon" /></el-icon>
              <span>{{ item.meta?.title }}</span>
            </el-menu-item>
          </el-sub-menu>
        </template>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <div class="header-left">
          <el-icon class="collapse-btn" @click="isCollapse = !isCollapse">
            <component :is="isCollapse ? 'Expand' : 'Fold'" />
          </el-icon>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item>首页</el-breadcrumb-item>
            <el-breadcrumb-item>{{ $route.meta.title }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <el-dropdown @command="onCommand">
            <span class="user-info">
              <el-avatar :size="32" :src="avatarUrl">{{ nickname.charAt(0) }}</el-avatar>
              <span class="nickname">{{ nickname }}</span>
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="password">修改密码</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>

    <el-dialog v-model="pwdDialog" title="修改密码" width="420px" @closed="resetPwdForm">
      <el-form ref="pwdFormRef" :model="pwdForm" :rules="pwdRules" label-position="top">
        <el-form-item label="原密码" prop="oldPassword">
          <el-input v-model="pwdForm.oldPassword" type="password" show-password placeholder="请输入当前登录密码" autocomplete="current-password" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="pwdForm.newPassword" type="password" show-password placeholder="至少 6 位" autocomplete="new-password" />
        </el-form-item>
        <el-form-item label="确认新密码" prop="confirmPassword">
          <el-input v-model="pwdForm.confirmPassword" type="password" show-password placeholder="请再次输入新密码" autocomplete="new-password" @keyup.enter="onSubmitPwd" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdDialog = false">取消</el-button>
        <el-button type="primary" :loading="pwdSaving" @click="onSubmitPwd">确认修改</el-button>
      </template>
    </el-dialog>
  </el-container>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { authApi } from '@/api'
import router, { menuGroups } from '@/router'

const isCollapse = ref(false)
const route = useRoute()
const userStore = useUserStore()
const nickname = computed(() => userStore.userInfo?.nickname || userStore.userInfo?.username || '管理员')
const avatarUrl = computed(() => userStore.userInfo?.avatar?.url || '')

const accessState = ref<'loading' | 'granted' | 'denied'>('loading')
function evaluateAccess() {
  if (!userStore.userInfo) { accessState.value = 'loading'; return }
  accessState.value = userStore.canAccessAdmin ? 'granted' : 'denied'
}
evaluateAccess()
watch(() => userStore.userInfo, evaluateAccess, { deep: true })
function onLogout() { userStore.logout() }

const visibleRoutes = computed(() => {
  const routes = router.options.routes.find((r) => r.path === '/')?.children || []
  return (routes as any[]).filter(
    (r) => !r.meta?.hidden && (!r.meta?.permission || userStore.hasPermission(r.meta.permission))
  )
})

const groupedMenus = computed(() =>
  menuGroups
    .map((group) => ({
      ...group,
      children: visibleRoutes.value.filter((r) => r.meta?.group === group.key),
    }))
    .filter((g) => g.children.length > 0)
    .sort((a, b) => a.order - b.order)
)

const defaultOpeneds = computed(() => {
  const current = visibleRoutes.value.find((r) => '/' + r.path === route.path)
  const groupKey = current?.meta?.group
  const group = groupKey ? menuGroups.find((g) => g.key === groupKey) : null
  return group ? [group.key] : []
})

onMounted(async () => {
  if (!userStore.userInfo) {
    try { await userStore.fetchUserInfo() } catch { /* 无效令牌等情况忽略，由拦截器处理登出 */ }
  }
  evaluateAccess()
})

const pwdDialog = ref(false)
const pwdFormRef = ref()
const pwdSaving = ref(false)
const pwdForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
const validateConfirm = (_rule: any, value: string, cb: any) => {
  if (value !== pwdForm.newPassword) cb(new Error('两次输入的新密码不一致'))
  else cb()
}
const pwdRules = {
  oldPassword: [{ required: true, message: '请输入原密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, message: '新密码至少 6 位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请确认新密码', trigger: 'blur' },
    { validator: validateConfirm, trigger: 'blur' },
  ],
}
function openPwdDialog() {
  resetPwdForm()
  pwdDialog.value = true
}
function resetPwdForm() {
  pwdForm.oldPassword = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
  pwdFormRef.value?.clearValidate?.()
}
async function onSubmitPwd() {
  await pwdFormRef.value?.validate()
  pwdSaving.value = true
  try {
    await authApi.changePassword({ oldPassword: pwdForm.oldPassword, newPassword: pwdForm.newPassword })
    pwdDialog.value = false
    sessionStorage.setItem('vp_pwd_changed', '1')
    userStore.logout()
  } finally {
    pwdSaving.value = false
  }
}

function onCommand(cmd: string) {
  if (cmd === 'logout') {
    ElMessageBox.confirm('确认退出登录？', '提示', { type: 'warning' }).then(() => userStore.logout()).catch(() => {})
  } else if (cmd === 'password') {
    openPwdDialog()
  }
}
</script>

<style scoped>
.layout { height: 100vh; }
.aside { background: #111827; transition: width .2s; overflow: hidden; display: flex; flex-direction: column; }
.logo { height: 60px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 20px; font-weight: 700; letter-spacing: 1px; border-bottom: 1px solid #1f2937; cursor: pointer; }
.aside .el-menu { border-right: none; flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: #374151 transparent; }
.aside .el-menu::-webkit-scrollbar { width: 6px; }
.aside .el-menu::-webkit-scrollbar-thumb { background: #374151; border-radius: 3px; }
.aside .el-menu::-webkit-scrollbar-thumb:hover { background: #4b5563; }
.aside .el-menu::-webkit-scrollbar-track { background: transparent; }
.header { background: #fff; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e5e7eb; }
.header-left, .header-right { display: flex; align-items: center; gap: 16px; }
.collapse-btn { font-size: 20px; cursor: pointer; }
.user-info { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.nickname { font-size: 14px; }
.main { background: #f5f7fa; padding: 0; overflow-y: auto; }
.forbidden-page { height: 100vh; display: flex; align-items: center; justify-content: center; background: #f5f7fa; }
.forbidden-card { text-align: center; background: #fff; padding: 48px 56px; border-radius: 12px; box-shadow: 0 12px 40px rgba(0,0,0,.08); }
.forbidden-icon { font-size: 56px; color: #f56c6c; margin-bottom: 16px; }
.forbidden-card h2 { margin: 0 0 8px; font-size: 22px; color: #303133; }
.forbidden-card p { margin: 0 0 24px; color: #909399; font-size: 14px; }
</style>
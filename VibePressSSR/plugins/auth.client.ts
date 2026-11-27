/**
 * 仅客户端：水合完成后从 localStorage 恢复令牌并拉取当前用户。
 * 未水合时 Header 渲染骨架占位，避免「登录按钮 → 头像」生硬闪烁。
 */
export default defineNuxtPlugin(async () => {
  const auth = useAuth()
  auth.syncFromStorage()
  if (auth.token.value) {
    await auth.fetchSession()
  }
  auth.isHydrated.value = true
})
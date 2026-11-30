/**
 * 仅客户端：水合完成后从 localStorage 恢复令牌并拉取当前用户。
 * 未水合时 Header 渲染骨架占位，避免「登录按钮 → 头像」生硬闪烁。
 */
export default defineNuxtPlugin((nuxtApp) => {
  const auth = useAuth()
  auth.syncFromStorage()
  nuxtApp.hook('app:mounted', async () => {
    if (auth.token.value) {
      await auth.fetchSession()
    }
    // 等待水合彻底完成后再翻转状态：app:mounted 触发时水合尚未收尾，
    // 同步/微任务内变更 isHydrated 会让客户端 vnode 提前切到 Fragment，
    // 与服务端渲染的占位 div 产生 hydration mismatch。setTimeout 跨到下一个宏任务，
    // 确保水合完成后再做正常的客户端 patch。
    await new Promise((r) => setTimeout(r, 0))
    auth.isHydrated.value = true
  })
})
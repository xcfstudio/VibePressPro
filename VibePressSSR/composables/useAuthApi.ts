/**
 * 带鉴权的 API 调用：自动注入 Authorization，遇 401 自动刷新令牌并重试。
 * 用法与 usePublicApi 一致：const api = useAuthApi(); api.get('/auth/me')
 */
export function useAuthApi() {
  const auth = useAuth()
  return {
    get: auth.get,
    post: auth.post,
    put: auth.put,
    del: auth.del,
  }
}
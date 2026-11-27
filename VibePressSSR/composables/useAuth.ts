/**
 * SSR 访客端认证（localStorage 方案，与 Admin 端共享 vp_token / vp_refresh_token）
 *
 * - 服务端无 localStorage，首屏渲染未登录骨架；客户端水合后由 plugins/auth.client.ts 拉取会话。
 * - 所有受保护请求自动注入 Authorization，遇 401 自动刷新令牌并重试一次（并发队列锁）。
 */

export interface AuthUser {
  id: number
  username: string
  nickname: string
  email?: string | null
  bio?: string
  avatar?: { url: string } | null
  roles: string[]
  permissions: string[]
}

const TOKEN_KEY = 'vp_token'
const REFRESH_KEY = 'vp_refresh_token'

function readStorage(key: string): string {
  if (import.meta.server) return ''
  try { return localStorage.getItem(key) || '' } catch { return '' }
}
function writeStorage(key: string, val: string) {
  if (import.meta.server) return
  try { localStorage.setItem(key, val) } catch { /* ignore */ }
}
function removeStorage(key: string) {
  if (import.meta.server) return
  try { localStorage.removeItem(key) } catch { /* ignore */ }
}

function isUnauthorized(err: any): boolean {
  if (!err) return false
  return err?.status === 401 || err?.statusCode === 401 || err?.response?.status === 401
}

export function useAuth() {
  const config = useRuntimeConfig()
  const baseURL = (config.public.apiBaseUrl as string) || '/api/v1'
  const router = useRouter()

  const user = useState<AuthUser | null>('auth-user', () => null)
  const token = useState<string>('auth-token', () => '')
  const isHydrated = useState<boolean>('auth-hydrated', () => false)

  // 仅客户端同步本地令牌（服务端保持空，渲染骨架）
  function syncFromStorage() {
    token.value = readStorage(TOKEN_KEY)
  }

  function persistTokens(at: string, rt: string) {
    token.value = at
    writeStorage(TOKEN_KEY, at)
    writeStorage(REFRESH_KEY, rt)
  }

  function clearTokens() {
    token.value = ''
    user.value = null
    removeStorage(TOKEN_KEY)
    removeStorage(REFRESH_KEY)
  }

  /** 原始请求：不带自动刷新重试（用于登录/注册/登出/刷新本身） */
  async function rawRequest<T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    opts: { query?: Record<string, any>; body?: any; withAuth?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {}
    if (opts.withAuth && token.value) headers.Authorization = `Bearer ${token.value}`
    const res: any = await $fetch(`${baseURL}${path}`, {
      method,
      query: opts.query,
      body: opts.body,
      headers,
      timeout: 15000,
    })
    if (res && typeof res === 'object' && 'code' in res) {
      if (res.code !== 0) throw new Error(res.msg || '请求失败')
      return res.data as T
    }
    return res as T
  }

  // 刷新令牌队列锁：并发 401 只刷一次
  let refreshPromise: Promise<string> | null = null

  async function refresh(): Promise<string> {
    const rt = readStorage(REFRESH_KEY)
    if (!rt) throw new Error('未登录')
    const data: any = await rawRequest('POST', '/auth/refresh', { body: { refreshToken: rt } })
    persistTokens(data.accessToken, data.refreshToken)
    if (data.user) user.value = data.user
    return data.accessToken
  }

  /** 受保护请求：自动鉴权 + 401 刷新重试一次 */
  async function request<T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    opts: { query?: Record<string, any>; body?: any } = {},
  ): Promise<T> {
    const run = async (): Promise<T> => rawRequest<T>(method, path, { ...opts, withAuth: true })
    try {
      return await run()
    } catch (err) {
      if (isUnauthorized(err) && readStorage(REFRESH_KEY)) {
        if (!refreshPromise) {
          refreshPromise = refresh().finally(() => { refreshPromise = null })
        }
        try {
          await refreshPromise
          return await run() // 用新令牌重试一次
        } catch (e) {
          clearTokens()
          throw e
        }
      }
      throw err
    }
  }

  const get = <T = any>(path: string, query?: Record<string, any>) => request<T>('GET', path, { query })
  const post = <T = any>(path: string, body?: any) => request<T>('POST', path, { body })
  const put = <T = any>(path: string, body?: any) => request<T>('PUT', path, { body })
  const del = <T = any>(path: string, query?: Record<string, any>) => request<T>('DELETE', path, { query })

  async function login(account: string, password: string): Promise<AuthUser> {
    const data: any = await rawRequest('POST', '/auth/login', { body: { account, password } })
    persistTokens(data.accessToken, data.refreshToken)
    user.value = data.user
    return data.user
  }

  async function register(payload: {
    username: string
    password: string
    email?: string
    nickname?: string
  }): Promise<AuthUser> {
    await rawRequest('POST', '/user/register', { body: payload })
    // 注册成功后自动登录，体验连贯
    return login(payload.username, payload.password)
  }

  async function fetchSession(): Promise<AuthUser | null> {
    if (!token.value) return null
    try {
      const u = await rawRequest<AuthUser>('GET', '/auth/me', { withAuth: true })
      user.value = u
      return u
    } catch (err) {
      // 令牌失效：尝试刷新一次
      if (isUnauthorized(err) && readStorage(REFRESH_KEY)) {
        try {
          await refresh()
          const u = await rawRequest<AuthUser>('GET', '/auth/me', { withAuth: true })
          user.value = u
          return u
        } catch { /* fallthrough */ }
      }
      clearTokens()
      return null
    }
  }

  async function logout() {
    const rt = readStorage(REFRESH_KEY)
    if (rt) {
      try { await rawRequest('POST', '/auth/logout', { body: { refreshToken: rt }, withAuth: true }) } catch { /* ignore */ }
    }
    clearTokens()
    // 登出后留在当前页；若当前是登录/注册页则回首页
    const p = router.currentRoute.value.path
    if (p === '/login' || p === '/register') await navigateTo('/')
  }

  const isLogin = computed(() => !!user.value)
  const isAdmin = computed(() => {
    const u = user.value
    if (!u) return false
    return u.permissions.includes('*') || u.roles.includes('admin')
  })
  function hasPermission(perm: string): boolean {
    const u = user.value
    if (!u) return false
    return u.permissions.includes('*') || u.permissions.includes(perm)
  }
  function hasRole(code: string): boolean {
    return !!user.value?.roles.includes(code)
  }
  function displayName(): string {
    const u = user.value
    if (!u) return ''
    return u.nickname || u.username
  }

  return {
    user,
    token,
    isHydrated,
    isLogin,
    isAdmin,
    syncFromStorage,
    fetchSession,
    login,
    register,
    logout,
    hasPermission,
    hasRole,
    displayName,
    get,
    post,
    put,
    del,
  }
}
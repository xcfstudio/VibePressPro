import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

const request: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
})

request.interceptors.request.use((config) => {
  const userStore = useUserStore()
  if (userStore.token) {
    config.headers.Authorization = `Bearer ${userStore.token}`
  }
  return config
})

let refreshing = false
let pendingQueue: Array<{
  resolve: (token: string) => void
  reject: (err: any) => void
}> = []

function onRefreshed(token: string) {
  pendingQueue.forEach((cb) => cb.resolve(token))
  pendingQueue = []
}

function onRefreshFailed(err: any) {
  pendingQueue.forEach((cb) => cb.reject(err))
  pendingQueue = []
}

async function tryRefresh(): Promise<string> {
  const userStore = useUserStore()
  if (refreshing) {
    return new Promise((resolve, reject) => {
      pendingQueue.push({ resolve, reject })
    })
  }
  refreshing = true
  try {
    const newToken = await userStore.refresh()
    onRefreshed(newToken)
    return newToken
  } catch (err) {
    onRefreshFailed(err)
    throw err
  } finally {
    refreshing = false
  }
}

request.interceptors.response.use(
  (response) => {
    const res = response.data
    if (res && typeof res === 'object' && 'code' in res) {
      if (res.code === 0) return res.data
      if (res.code === 2002 || res.code === 2001) {
        return handleTokenExpired(response.config, res)
      }
      ElMessage.error(res.msg || '请求失败')
      return Promise.reject(res)
    }
    return res
  },
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const config = error.config as InternalAxiosRequestConfig
      if (config && !(config as any).__isRetry) {
        return handleTokenExpired(config, error)
      }
      const userStore = useUserStore()
      userStore.logout()
    }
    ElMessage.error((error as any).response?.data?.msg || error.message || '网络错误')
    return Promise.reject(error)
  },
)

async function handleTokenExpired(config: InternalAxiosRequestConfig, originalError: any) {
  const userStore = useUserStore()
  if (!userStore.refreshToken) {
    userStore.logout()
    return Promise.reject(originalError)
  }
  try {
    const newToken = await tryRefresh()
    config.headers.Authorization = `Bearer ${newToken}`
    ;(config as any).__isRetry = true
    return request(config)
  } catch {
    userStore.logout()
    ElMessage.error('登录已过期，请重新登录')
    return Promise.reject(originalError)
  }
}

export default request
/** 服务端内部调用后端的封装（仅在 server 侧使用，不暴露给浏览器） */
export function useApi() {
  const config = useRuntimeConfig()
  const baseURL = config.apiInternalUrl as string

  async function get<T = any>(path: string, query?: Record<string, any>): Promise<T> {
    const res: any = await $fetch(`${baseURL}${path}`, { query, timeout: 10000 })
    if (res && typeof res === 'object' && 'code' in res) {
      if (res.code !== 0) throw new Error(res.msg || '请求失败')
      return res.data as T
    }
    return res as T
  }

  async function post<T = any>(path: string, body: any): Promise<T> {
    const res: any = await $fetch(`${baseURL}${path}`, { method: 'POST', body, timeout: 10000 })
    if (res && typeof res === 'object' && 'code' in res) {
      if (res.code !== 0) throw new Error(res.msg || '请求失败')
      return res.data as T
    }
    return res as T
  }

  return { get, post }
}

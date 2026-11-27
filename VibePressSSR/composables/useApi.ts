/** 
 * 同构数据获取：服务端用内网地址，客户端用公网地址。
 * useAsyncData 的 handler 在 SSR 时于服务端执行，注水后在客户端也可能执行。
 */
export function usePublicApi() {
  const config = useRuntimeConfig()
  const isServer = import.meta.server
  const baseURL = isServer
    ? (config.apiInternalUrl as string)
    : (config.public.apiBaseUrl as string)

  async function get<T = any>(path: string, query?: Record<string, any>): Promise<T> {
    const res: any = await $fetch(`${baseURL}${path}`, { query, timeout: 10000 })
    if (res && typeof res === 'object' && 'code' in res) {
      if (res.code !== 0) throw createError({ statusCode: 404, statusMessage: res.msg })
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

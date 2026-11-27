import { useUserStore } from '@/stores/user'

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export async function streamSSE(
  path: string,
  body: any,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
  onThinking?: (text: string) => void,
) {
  const userStore = useUserStore()

  async function doFetch(token: string) {
    return fetch(BASE_URL + path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify(body),
      signal,
    })
  }

  let res = await doFetch(userStore.token)
  if (res.status === 401 && userStore.refreshToken) {
    try {
      const newToken = await userStore.refresh()
      res = await doFetch(newToken)
    } catch {
      userStore.logout()
      throw new Error('登录已过期，请重新登录')
    }
  }
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    try { const t = await res.text(); if (t) msg = t } catch { /* ignore */ }
    throw new Error(msg)
  }
  if (!res.body) throw new Error('当前环境不支持流式读取')

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop() || ''
    for (const evt of events) {
      for (const line of evt.split('\n')) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') continue
        try {
          const obj = JSON.parse(data)
          if (obj.error) throw new Error(obj.error)
          if (typeof obj.thinking === 'string' && obj.thinking) onThinking?.(obj.thinking)
          if (typeof obj.content === 'string') onChunk(obj.content)
        } catch (e) {
          if (e instanceof Error && e.message) throw e
        }
      }
    }
  }
}
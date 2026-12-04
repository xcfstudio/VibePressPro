import { postApi } from '@/api'

const cache = new Map<number, string | null>()
const pending = new Set<number>()
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | null = null

function notify() {
  listeners.forEach((fn) => {
    try { fn() } catch { /* ignore */ }
  })
}

function flush() {
  if (timer) { clearTimeout(timer); timer = null }
  const ids = [...pending]
  pending.clear()
  if (!ids.length) return
  postApi.titles(ids)
    .then((data: any) => {
      for (const id of ids) {
        const raw = data?.[id] ?? data?.[String(id)]
        cache.set(id, raw == null ? null : String(raw))
      }
    })
    .catch(() => { /* 不写入缓存，允许重试 */ })
    .finally(notify)
}

export function getCachedTitle(id: number): string | null | undefined {
  return cache.get(id)
}

export function ensureTitle(id: number, onChange: () => void) {
  listeners.add(onChange)
  if (cache.has(id)) return
  pending.add(id)
  if (!timer) timer = setTimeout(flush, 50)
}

export function flushTitlesNow() {
  if (timer) flush()
}

export function removeTitleListener(fn: () => void) {
  listeners.delete(fn)
}
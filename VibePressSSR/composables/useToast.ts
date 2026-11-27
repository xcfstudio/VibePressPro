/** 全局轻量 Toast（仅客户端） */
export function useToast() {
  function show(msg: string, type: 'info' | 'success' | 'error' = 'info', duration = 2500) {
    if (import.meta.server || !msg) return
    const el = document.createElement('div')
    el.className = 'vp-toast'
      + (type === 'error' ? ' vp-toast-error' : type === 'success' ? ' vp-toast-success' : '')
    el.textContent = msg
    document.body.appendChild(el)
    window.setTimeout(() => {
      el.style.opacity = '0'
      el.style.transition = 'opacity .25s'
      window.setTimeout(() => el.remove(), 260)
    }, duration)
  }
  return {
    show,
    success: (m: string, d?: number) => show(m, 'success', d),
    error: (m: string, d?: number) => show(m, 'error', d),
  }
}
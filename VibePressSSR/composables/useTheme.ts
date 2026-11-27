export type ThemeMode = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'vibepress-theme'

function apply(theme: 'light' | 'dark') {
  if (import.meta.client) {
    document.documentElement.dataset.theme = theme
  }
}

function flashTransition() {
  if (!import.meta.client) return
  const el = document.documentElement
  el.classList.add('theme-transition')
  window.setTimeout(() => el.classList.remove('theme-transition'), 500)
}

function systemPrefersDark(): boolean {
  if (!import.meta.client) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function resolve(mode: ThemeMode): 'light' | 'dark' {
  return mode === 'system' ? (systemPrefersDark() ? 'dark' : 'light') : mode
}

export function useTheme(defaultMode?: ThemeMode | { value: ThemeMode } | (() => ThemeMode)) {
  const resolveDefault = (): ThemeMode => {
    if (!defaultMode) return 'system'
    if (typeof defaultMode === 'function') return (defaultMode as () => ThemeMode)()
    if (typeof (defaultMode as { value: ThemeMode }).value !== 'undefined') return (defaultMode as { value: ThemeMode }).value
    return defaultMode as ThemeMode
  }
  const stored = import.meta.client ? (localStorage.getItem(STORAGE_KEY) as ThemeMode) : null
  const mode = ref<ThemeMode>(stored || resolveDefault() || 'system')
  const isDark = ref(resolve(mode.value) === 'dark')

  function persist() {
    if (import.meta.client) localStorage.setItem(STORAGE_KEY, mode.value)
  }

  function sync() {
    const resolved = resolve(mode.value)
    const prev = import.meta.client ? document.documentElement.dataset.theme : null
    isDark.value = resolved === 'dark'
    apply(resolved)
    if (import.meta.client && prev && prev !== resolved) flashTransition()
  }

  function toggle() {
    mode.value = isDark.value ? 'light' : 'dark'
    persist()
    sync()
  }

  function setMode(m: ThemeMode) {
    mode.value = m
    persist()
    sync()
  }

  let mql: MediaQueryList | null = null
  onMounted(() => {
    sync()
    if (window.matchMedia) {
      mql = window.matchMedia('(prefers-color-scheme: dark)')
      const handler = () => {
        if (mode.value === 'system') sync()
      }
      mql.addEventListener('change', handler)
      onBeforeUnmount(() => mql?.removeEventListener('change', handler))
    }
  })

  return { mode, isDark, toggle, setMode }
}
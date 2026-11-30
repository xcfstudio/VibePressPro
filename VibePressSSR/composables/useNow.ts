const STATE_KEY = 'app-now'
let clientTimer: ReturnType<typeof setInterval> | null = null

export function useNow() {
  const now = useState<number>(STATE_KEY, () => Date.now())

  onMounted(() => {
    now.value = Date.now()
    if (!clientTimer) {
      clientTimer = setInterval(() => {
        now.value = Date.now()
      }, 60000)
    }
  })

  return now
}
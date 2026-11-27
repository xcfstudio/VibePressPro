import type { Directive } from 'vue'
import { useUserStore } from '@/stores/user'

const permission: Directive = {
  mounted(el, binding) {
    const userStore = useUserStore()
    const value = binding.value as string | string[]
    const perms = Array.isArray(value) ? value : [value]
    const allowed = userStore.permissions.includes('*') || perms.some((p) => userStore.permissions.includes(p))
    if (!allowed) el.parentNode?.removeChild(el)
  },
}

export default permission

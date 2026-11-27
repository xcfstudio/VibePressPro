import type { Directive } from 'vue'

function findInput(el: HTMLElement): HTMLInputElement | null {
  if (el instanceof HTMLInputElement) return el
  return el.querySelector('input')
}

function apply(el: HTMLElement) {
  const input = findInput(el)
  if (!input) return

  const isPassword = input.type === 'password'
  input.autocomplete = isPassword ? 'new-password' : 'off'

  if (!input.name) input.name = 'no_autofill_field'

  // 未解锁前始终维持只读，对抗组件重渲染（v-model 回填、type 切换等）把 readOnly 重置为可编辑
  if (input.dataset.noAutofillUnlocked !== '1') {
    input.readOnly = true
  }

  if (input.dataset.noAutofillBound) return
  input.dataset.noAutofillBound = '1'

  const unlock = () => {
    input.dataset.noAutofillUnlocked = '1'
    input.readOnly = false
  }
  input.addEventListener('focus', unlock, { once: true })
  input.addEventListener('mousedown', unlock, { once: true })
  input.addEventListener('touchstart', unlock, { once: true })
  input.addEventListener('keydown', unlock, { once: true })
}

const noAutofill: Directive<HTMLElement> = {
  mounted(el) {
    apply(el)
  },
  updated(el) {
    apply(el)
  },
}

export default noAutofill
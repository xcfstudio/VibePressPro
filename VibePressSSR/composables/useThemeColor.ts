import { computed } from 'vue'
import { useHead } from '#imports'

const DEFAULT_THEME_COLOR = '#6366f1'

type RGB = { r: number; g: number; b: number }

function parseHex(input: string): RGB | null {
  const hex = input.trim().replace(/^#/, '')
  const m = /^([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex)
  if (!m) return null
  const h = m[1].length === 3
    ? m[1].split('').map((c) => c + c).join('')
    : m[1]
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  }
}

function clamp255(n: number) {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return {
    r: clamp255(a.r + (b.r - a.r) * t),
    g: clamp255(a.g + (b.g - a.g) * t),
    b: clamp255(a.b + (b.b - a.b) * t),
  }
}

const WHITE: RGB = { r: 255, g: 255, b: 255 }
const BLACK: RGB = { r: 0, g: 0, b: 0 }

function lighten(c: RGB, t: number) { return mix(c, WHITE, t) }
function darken(c: RGB, t: number) { return mix(c, BLACK, t) }

function hex(c: RGB) {
  const to = (n: number) => n.toString(16).padStart(2, '0')
  return `#${to(c.r)}${to(c.g)}${to(c.b)}`
}

function rgba(c: RGB, a: number) {
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`
}

function buildCss(base: RGB): string {
  const L10 = lighten(base, 0.1)
  const L22 = lighten(base, 0.22)
  const D10 = darken(base, 0.1)
  const D18 = darken(base, 0.18)
  const pale = lighten(base, 0.82)

  const lines: string[] = []
  lines.push('html:not([data-theme="dark"]) {')
  lines.push(`  --primary: ${hex(base)};`)
  lines.push(`  --primary-dark: ${hex(D18)};`)
  lines.push(`  --primary-soft: ${hex(pale)};`)
  lines.push(`  --primary-rgb: ${base.r}, ${base.g}, ${base.b};`)
  lines.push(`  --grad-brand: linear-gradient(135deg, ${hex(L22)} 0%, ${hex(base)} 55%, ${hex(D10)} 100%);`)
  lines.push(`  --grad-hero: radial-gradient(ellipse at top, ${rgba(base, 0.15)}, transparent 60%);`)
  lines.push(`  --hero-glow-1: radial-gradient(circle at 15% 18%, ${rgba(base, 0.14)}, transparent 42%);`)
  lines.push(`  --hero-glow-2: radial-gradient(circle at 85% 82%, ${rgba(D10, 0.14)}, transparent 46%);`)
  lines.push(`  --hero-glow-3: radial-gradient(circle at 50% 120%, ${rgba(L22, 0.12)}, transparent 55%);`)
  lines.push(`  --hero-grid-color: ${rgba(base, 0.08)};`)
  lines.push(`  --hero-border: ${rgba(base, 0.28)};`)
  lines.push(`  --hero-corner: ${rgba(base, 0.55)};`)
  lines.push(`  --hero-shadow: 0 18px 44px -18px ${rgba(D10, 0.25)}, 0 2px 8px rgba(15,23,42,.05);`)
  lines.push(`  --hero-title-grad: linear-gradient(120deg, ${hex(base)} 0%, ${hex(D18)} 50%, ${hex(L10)} 100%);`)
  lines.push(`  --hero-title-glow: ${rgba(base, 0)};`)
  lines.push(`  --hero-num-glow: ${rgba(D10, 0)};`)
  lines.push(`  --hero-eyebrow-text: ${hex(D18)};`)
  lines.push(`  --hero-eyebrow-bg: ${rgba(base, 0.08)};`)
  lines.push(`  --hero-eyebrow-border: ${rgba(base, 0.28)};`)
  lines.push(`  --hero-eyebrow-shadow: 0 2px 6px ${rgba(D10, 0.08)};`)
  lines.push(`  --hero-stat-line: ${rgba(base, 0.2)};`)
  lines.push(`  --hero-outline-border: ${rgba(base, 0.4)};`)
  lines.push(`  --hero-bg: linear-gradient(135deg, #ffffff 0%, ${hex(lighten(base, 0.9))} 45%, ${hex(pale)} 100%);`)
  lines.push(`  --hero-text: ${hex(darken(base, 0.55))};`)
  lines.push(`  --hero-outline-text: ${hex(darken(base, 0.45))};`)
  lines.push('}')
  lines.push('html[data-theme="dark"] {')
  lines.push(`  --primary-soft: ${rgba(base, 0.18)};`)
  lines.push(`  --grad-hero: radial-gradient(ellipse at top, ${rgba(L22, 0.22)}, transparent 60%);`)
  lines.push(`  --hero-glow-1: radial-gradient(circle at 15% 18%, ${rgba(L22, 0.16)}, transparent 42%);`)
  lines.push(`  --hero-glow-2: radial-gradient(circle at 85% 82%, ${rgba(base, 0.18)}, transparent 46%);`)
  lines.push(`  --hero-glow-3: radial-gradient(circle at 50% 120%, ${rgba(base, 0.16)}, transparent 55%);`)
  lines.push(`  --hero-grid-color: ${rgba(L22, 0.1)};`)
  lines.push(`  --hero-border: ${rgba(L22, 0.4)};`)
  lines.push(`  --hero-corner: ${rgba(L22, 0.7)};`)
  lines.push(`  --hero-shadow: 0 20px 50px -12px rgba(0,0,0,.65), 0 0 0 1px ${rgba(L22, 0.2)};`)
  lines.push(`  --hero-title-grad: linear-gradient(120deg, ${hex(L22)} 0%, ${hex(base)} 45%, ${hex(L10)} 100%);`)
  lines.push(`  --hero-title-glow: ${rgba(L22, 0.55)};`)
  lines.push(`  --hero-num-glow: ${rgba(base, 0.5)};`)
  lines.push(`  --hero-eyebrow-text: ${hex(L22)};`)
  lines.push(`  --hero-eyebrow-bg: ${rgba(L22, 0.1)};`)
  lines.push(`  --hero-eyebrow-border: ${rgba(L22, 0.35)};`)
  lines.push(`  --hero-eyebrow-shadow: 0 0 16px ${rgba(L22, 0.16)} inset, 0 0 10px ${rgba(L22, 0.12)};`)
  lines.push(`  --hero-stat-line: ${rgba(L22, 0.25)};`)
  lines.push(`  --hero-outline-border: ${rgba(L22, 0.5)};`)
  lines.push(`  --hero-bg: linear-gradient(135deg, ${hex(darken(base, 0.9))} 0%, ${hex(darken(base, 0.78))} 50%, ${hex(darken(base, 0.9))} 100%);`)
  lines.push(`  --hero-text: ${hex(lighten(base, 0.85))};`)
  lines.push(`  --hero-outline-text: ${hex(lighten(base, 0.7))};`)
  lines.push('}')
  return lines.join('\n')
}

export function useThemeColor(colorRef: { value: string | undefined | null }) {
  const css = computed(() => {
    const raw = colorRef.value
    const color = (typeof raw === 'string' && raw.trim()) ? raw.trim() : DEFAULT_THEME_COLOR
    if (color.toLowerCase() === DEFAULT_THEME_COLOR) return ''
    const rgb = parseHex(color)
    if (!rgb) return ''
    return buildCss(rgb)
  })
  useHead(() => (css.value ? { style: [{ innerHTML: css.value }] } : {}))
}
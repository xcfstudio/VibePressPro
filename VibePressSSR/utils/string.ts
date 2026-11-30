export function firstChar(input: string | null | undefined, fallback = '?'): string {
  const s = (input ?? '').trim()
  if (!s) return fallback
  return Array.from(s)[0] ?? fallback
}
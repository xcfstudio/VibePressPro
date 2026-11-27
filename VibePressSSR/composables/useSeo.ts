export function useSiteOrigin(): string {
  const config = useRuntimeConfig()
  return String(config.public.siteUrl || '').replace(/\/+$/, '')
}

export function toAbsoluteUrl(origin: string, url?: string | null): string {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return url.startsWith('/') ? origin + url : origin + '/' + url
}

export function useCanonical(path?: string) {
  const route = useRoute()
  const origin = useSiteOrigin()
  useHead({
    link: [{ rel: 'canonical', href: () => origin + (path ?? route.path) }],
  })
}

export function useNoIndex() {
  useSeoMeta({ robots: 'noindex, nofollow' })
}
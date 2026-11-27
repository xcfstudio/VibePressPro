function xmlEscape(v: string) {
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}
function lastmodOf(p: any) {
  const d = p?.updatedAt || p?.publishedAt || p?.createdAt
  if (!d) return ''
  const t = new Date(d)
  return Number.isNaN(t.getTime()) ? '' : t.toISOString().slice(0, 10)
}
function flattenCategories(list: any[]): any[] {
  const out: any[] = []
  for (const c of list || []) {
    out.push(c)
    if (Array.isArray(c.children)) out.push(...flattenCategories(c.children))
  }
  return out
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const base = String(config.public.siteUrl || '').replace(/\/+$/, '')
  const api = useApi()

  const entries: { loc: string; lastmod?: string; changefreq?: string; priority?: string }[] = []
  const add = (path: string, opts: { lastmod?: string; changefreq?: string; priority?: string } = {}) => {
    if (!path) return
    entries.push({ loc: base + path, ...opts })
  }

  add('/', { changefreq: 'daily', priority: '1.0' })
  add('/archive', { changefreq: 'weekly', priority: '0.5' })

  const fetchAll = async (path: string, pageSize = 50): Promise<any[]> => {
    const all: any[] = []
    let page = 1
    while (page <= 200) {
      try {
        const res: any = await api.get(path, { page, pageSize })
        const list = res?.list || (Array.isArray(res) ? res : [])
        all.push(...list)
        if (!Array.isArray(res?.list) || list.length < pageSize) break
      } catch (e: any) {
        console.warn(`[sitemap] fetch ${path} page ${page} failed:`, e?.message)
        break
      }
      page += 1
    }
    return all
  }

  const posts = await fetchAll('/post')
  for (const p of posts) {
    if (!p?.slug || p.status === 'draft' || p.visibility === 'password') continue
    add(`/post/${encodeURIComponent(p.slug)}`, { lastmod: lastmodOf(p), changefreq: 'weekly', priority: '0.8' })
  }

  try {
    const pages: any = await api.get('/page')
    const list = Array.isArray(pages) ? pages : pages?.list || []
    for (const p of list) {
      if (!p?.slug) continue
      add(`/page/${encodeURIComponent(p.slug)}`, { lastmod: lastmodOf(p), changefreq: 'monthly', priority: '0.7' })
    }
  } catch (e: any) { console.warn('[sitemap] fetch /page failed:', e?.message) }

  try {
    const cats: any = await api.get('/category')
    for (const c of flattenCategories(Array.isArray(cats) ? cats : [])) {
      if (!c?.slug) continue
      add(`/category/${encodeURIComponent(c.slug)}`, { lastmod: lastmodOf(c), changefreq: 'weekly', priority: '0.6' })
    }
  } catch (e: any) { console.warn('[sitemap] fetch /category failed:', e?.message) }

  try {
    const tags: any = await api.get('/tag')
    for (const t of Array.isArray(tags) ? tags : []) {
      if (!t?.slug) continue
      add(`/tag/${encodeURIComponent(t.slug)}`, { lastmod: lastmodOf(t), changefreq: 'weekly', priority: '0.6' })
    }
  } catch (e: any) { console.warn('[sitemap] fetch /tag failed:', e?.message) }

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url>
    <loc>${xmlEscape(e.loc)}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ''}${e.changefreq ? `\n    <changefreq>${e.changefreq}</changefreq>` : ''}${e.priority ? `\n    <priority>${e.priority}</priority>` : ''}
  </url>`).join('\n')}
</urlset>`

  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return body
})
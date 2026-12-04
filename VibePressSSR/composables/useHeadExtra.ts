interface HeadEntries {
  meta: any[]
  link: any[]
  base: any[]
  script: any[]
  style: any[]
  noscript: any[]
}

const VOID_TAGS = new Set(['meta', 'link', 'base'])
const CONTAINER_TAGS = new Set(['script', 'style', 'noscript'])

function parseAttrs(str: string): Record<string, any> {
  const attrs: Record<string, any> = {}
  const re = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'`=<>]+)))?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(str)) !== null) {
    const name = m[1].toLowerCase()
    attrs[name] = m[2] ?? m[3] ?? m[4] ?? true
  }
  return attrs
}

function parseHeadHtml(html: string): HeadEntries {
  const entries: HeadEntries = { meta: [], link: [], base: [], script: [], style: [], noscript: [] }
  if (!html) return entries
  const cleaned = html.replace(/<!--[\s\S]*?-->/g, '')
  const re = /<(meta|link|base|script|style|noscript)\b([^>]*?)(\/?)>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(cleaned)) !== null) {
    const tag = m[1].toLowerCase()
    const entry: Record<string, any> = parseAttrs(m[2])
    if (VOID_TAGS.has(tag)) {
      entries[tag as keyof HeadEntries].push(entry)
      continue
    }
    if (CONTAINER_TAGS.has(tag)) {
      const closeTag = `</${tag}>`
      const rest = cleaned.slice(m.index + m[0].length)
      const end = rest.toLowerCase().indexOf(closeTag)
      entry.innerHTML = end >= 0 ? rest.slice(0, end) : ''
      entries[tag as keyof HeadEntries].push(entry)
      if (end >= 0) re.lastIndex = m.index + m[0].length + end + closeTag.length
    }
  }
  return entries
}

export function useHeadExtra(html: string) {
  if (!html) return
  const parsed = parseHeadHtml(html)
  useHead({
    meta: parsed.meta,
    link: parsed.link,
    base: parsed.base,
    style: parsed.style,
    script: parsed.script,
    noscript: parsed.noscript,
  })
}
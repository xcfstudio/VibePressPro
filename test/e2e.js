/**
 * 全系统端到端冒烟验收（不内联任何明文凭据，均从 .env.development 读取）
 * 覆盖：后端 API / RBAC / 文章全流程 / Swagger / Admin / SSR / SEO
 */
const fs = require('fs')
const path = require('path')
const http = require('http')

const env = {}
for (const line of fs.readFileSync(path.join(__dirname, '../VibePressServer/.env.development'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
  if (m) env[m[1]] = m[2]
}

function req(port, method, urlPath, body, token) {
  return new Promise((resolve) => {
    const data = body ? JSON.stringify(body) : null
    const headers = { 'Content-Type': 'application/json' }
    if (data) headers['Content-Length'] = Buffer.byteLength(data)
    if (token) headers.Authorization = `Bearer ${token}`
    const r = http.request({ host: 'localhost', port, method, path: urlPath, headers }, (res) => {
      let buf = ''
      res.on('data', (c) => (buf += c))
      res.on('end', () => {
        let p; try { p = JSON.parse(buf) } catch { p = buf }
        resolve({ status: res.statusCode, body: p, raw: buf })
      })
    })
    r.on('error', (e) => resolve({ status: 0, body: { error: e.message }, raw: '' }))
    if (data) r.write(data)
    r.end()
  })
}

const results = []
const check = (name, cond, detail) => results.push({ name, pass: !!cond, detail })

;(async () => {
  console.log('===== VibePress 全系统验收 =====\n')

  // ---- 后端 ----
  console.log('--- VibePressServer (:3003) ---')
  let r = await req(3003, 'GET', '/health')
  check('后端健康检查', r.status === 200 && r.body.code === 0)

  r = await req(3003, 'GET', '/api/docs-json')
  const paths = r.body && r.body.paths ? Object.keys(r.body.paths) : []
  check('Swagger 接口数 >= 60', paths.length >= 60, `${paths.length} 条路径`)

  r = await req(3003, 'POST', '/api/v1/auth/login', { account: env.SEED_ADMIN_USERNAME, password: env.SEED_ADMIN_PASSWORD })
  const token = r.body?.data?.accessToken
  check('管理员登录', !!token)

  r = await req(3003, 'GET', '/api/v1/user', null)
  check('未登录访问管理接口被拒(401)', r.status === 401)

  if (token) {
    const uniq = Date.now()
    const slug = `e2e-${uniq}`
    r = await req(3003, 'POST', '/api/v1/post', {
      title: `端到端测试 ${uniq}`, slug,
      contentHtml: '<h2>正文标题E2E</h2><p>这是一段用于验证服务端渲染的正文文本E2E内容。</p>',
      status: 'published', visibility: 'public', tags: ['E2E'],
    }, token)
    check('创建并发布文章', r.status === 200 || r.status === 201, { status: r.status })

    r = await req(3003, 'GET', '/api/v1/post/' + slug)
    const html = r.body?.data?.contentHtml
    check('文章详情返回富文本 HTML', !!html && html.includes('正文标题E2E'))

    r = await req(3003, 'GET', '/api/v1/setting/public')
    check('公开站点配置', r.body?.code === 0 && !!r.body?.data)

    // ---- SSR 用刚发布的 slug ----
    console.log('\n--- VibePressSSR (:3000) ---')
    r = await req(3000, 'GET', '/')
    check('SSR 首页 200', r.status === 200)

    r = await req(3000, 'GET', '/post/' + slug)
    check('SSR 文章页 200', r.status === 200)
    check('★ 富文本正文出现在服务端 HTML 源码中', r.status === 200 && r.raw.includes('正文标题E2E') && r.raw.includes('服务端渲染的正文文本E2E内容'),
      { containsTitle: r.raw.includes('正文标题E2E'), containsBody: r.raw.includes('服务端渲染的正文文本E2E内容') })
    check('SSR SEO title 输出', r.raw.includes('<title>') && r.raw.includes('端到端测试'))

    r = await req(3000, 'GET', '/sitemap.xml')
    check('sitemap.xml 含文章链接', r.status === 200 && r.raw.includes(slug), { status: r.status })
    r = await req(3000, 'GET', '/robots.txt')
    check('robots.txt', r.status === 200 && r.raw.includes('Sitemap:'))
    r = await req(3000, 'GET', '/archive')
    check('SSR 归档页 200', r.status === 200)
    r = await req(3000, 'GET', '/search?q=E2E')
    check('SSR 搜索页 200', r.status === 200)
  }

  // ---- Admin ----
  console.log('\n--- VibePressAdmin (:5173) ---')
  r = await req(5173, 'GET', '/')
  check('后台页面 200', r.status === 200)
  r = await req(5173, 'GET', '/api/v1/setting/public')
  check('后台 API 代理转发正常', r.status === 200 && r.body?.code === 0)

  // ---- 汇总 ----
  let pass = 0
  console.log('\n===== 验收结果 =====')
  for (const x of results) {
    console.log(`${x.pass ? '✅ PASS' : '❌ FAIL'}  ${x.name}`)
    if (!x.pass && x.detail) console.log('        ', JSON.stringify(x.detail))
    if (x.pass) pass++
  }
  console.log(`\n通过 ${pass}/${results.length}`)
  process.exit(pass === results.length ? 0 : 1)
})().catch((e) => { console.error(e); process.exit(1) })

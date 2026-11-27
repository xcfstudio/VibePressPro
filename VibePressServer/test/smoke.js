// 冒烟测试：从 .env.development 读取凭据，不内联明文密码
const fs = require('fs');
const path = require('path');
const http = require('http');

const env = {};
const envPath = path.join(process.cwd(), '.env.development');
for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}
const BASE = 'http://localhost:3003';

function req(method, urlPath, body, token) {
  return new Promise((resolve) => {
    const data = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (data) headers['Content-Length'] = Buffer.byteLength(data);
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const r = http.request(`${BASE}${urlPath}`, { method, headers }, (res) => {
      let buf = '';
      res.on('data', (c) => (buf += c));
      res.on('end', () => {
        let parsed; try { parsed = JSON.parse(buf); } catch { parsed = buf; }
        resolve({ status: res.statusCode, body: parsed });
      });
    });
    r.on('error', (e) => resolve({ status: 0, body: { error: e.message } }));
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  const results = [];
  const check = (name, cond, detail) => results.push({ name, pass: !!cond, detail });

  let r = await req('GET', '/health');
  check('GET /health', r.status === 200 && r.body.code === 0, r.body);

  r = await req('GET', '/api/docs-json');
  const pathCount = r.body && r.body.paths ? Object.keys(r.body.paths).length : 0;
  check('Swagger docs-json', r.status === 200 && pathCount >= 40, `接口路径数=${pathCount}`);

  r = await req('GET', '/api/v1/setting/public');
  check('GET /setting/public', r.status === 200 && r.body.code === 0, r.body.data);

  r = await req('POST', '/api/v1/auth/login', {
    account: env.SEED_ADMIN_USERNAME,
    password: env.SEED_ADMIN_PASSWORD,
  });
  const token = r.body && r.body.data && r.body.data.accessToken;
  check('POST /auth/login', !!token, { status: r.status, hasToken: !!token });

  if (token) {
    r = await req('GET', '/api/v1/auth/me', null, token);
    check('GET /auth/me', r.status === 200 && !!r.body.data, { status: r.status, username: r.body.data && r.body.data.username });

    r = await req('POST', '/api/v1/post', {
      title: '冒烟测试文章 ' + Date.now(),
      slug: 'smoke-' + Date.now(),
      contentHtml: '<h2>SSR标题</h2><p>这是用于验证服务端渲染的正文内容 VibePress Smoke Test.</p>',
      status: 'published',
      visibility: 'public',
      tags: ['测试'],
    }, token);
    const slug = r.body && r.body.data && r.body.data.slug;
    check('POST /post (创建并发布)', r.status === 201 || r.status === 200 || !!slug, { status: r.status, slug });

    if (slug) {
      r = await req('GET', '/api/v1/post/' + slug);
      const html = r.body && r.body.data && r.body.data.contentHtml;
      check('GET /post/:slug (公开详情)', r.status === 200 && !!html && html.includes('SSR标题'), { status: r.status, hasHtml: !!html });
    }

    r = await req('GET', '/api/v1/post', null);
    check('GET /post (公开列表)', r.status === 200 && Array.isArray(r.body.data.list), { total: r.body.data && r.body.data.total });
  }

  r = await req('GET', '/api/v1/user', null);
  check('越权拦截 GET /user 未登录', r.status === 401, { status: r.status });

  let pass = 0;
  for (const x of results) {
    console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${x.name}`);
    if (!x.pass) console.log('       ', JSON.stringify(x.detail));
    if (x.pass) pass++;
  }
  console.log(`\n结果: ${pass}/${results.length} 通过`);
  process.exit(pass === results.length ? 0 : 1);
})();

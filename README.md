<div align="center">

# 🌀 VibePressPro

**现代化、SEO 友好的前后端分离博客 / Headless CMS**

让创作回归纯粹，让内容被搜索引擎看见。

[![](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com)
[![](https://img.shields.io/badge/Vue-3-42b883?logo=vue.js&logoColor=white)](https://vuejs.org)
[![](https://img.shields.io/badge/Nuxt-3-00DC82?logo=nuxt.js&logoColor=white)](https://nuxt.com)
[![](https://img.shields.io/badge/PostgreSQL-14%2B-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![](https://img.shields.io/badge/Node-%E2%89%A520-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](#-license)

![VibePressPro Preview](https://a0ai.marscode.cn/api/ide/v1/text_to_image?prompt=Modern%20headless%20CMS%20blog%20platform%20dashboard%20preview%2C%20dual-panel%20layout%20showing%20admin%20panel%20and%20visitor%20blog%20page%2C%20clean%20minimal%20design%20with%20blue%20accent%20gradient%2C%20dark%20mode%2C%20article%20cards%20with%20cover%20images%2C%20statistics%20widgets%2C%20navigation%20sidebar%2C%20high%20fidelity%20UI%20mockup%2C%20soft%20rounded%20corners%2C%20professional%20web%20app%20interface&image_size=landscape_16_9)

</div>

---

## 🌟 为什么选择 VibePressPro

| 痛点 | VibePressPro 的解法 |
|---|---|
| 传统博客 SEO 差、首屏慢 | **Nuxt 3 SSR** 服务端渲染，开箱即用的 `sitemap.xml` / `robots.txt`，零 FOUC 主题切换 |
| 前后端耦合、难以扩展 | **Headless 架构**，后端纯 RESTful API，后台 / 访客端 / 第三方客户端自由接入 |
| 写作效率低 | 内置 **AI 写作助手**（流式写作、润色、摘要、SEO 生成），Tiptap 富文本 + Markdown 双格式 |
| 阅读量统计不准、易被刷 | **异步聚合 + 水位线**架构，IP+UA 短时去重防刷，停机不丢数据 |
| 图片管理混乱 | 媒体 **UUID 化**，同图共享，自动生成多尺寸 WebP 缩略图，1 年 immutable 缓存 |
| 安全顾虑 | JWT 双 Token + **TOTP 动态码**二步验证、RBAC 细粒度权限、敏感词过滤、生产默认关闭 Swagger |

---

## ✨ 核心特性

### 📝 内容创作
- **文章管理**：草稿 / 发布 / 定时发布（每分钟自动检查）、置顶、密码保护、可见性控制
- **富文本编辑器**：基于 Tiptap，支持表格、图片、链接、下划线等扩展，Markdown 与 HTML 双向存储
- **分类 & 标签**：slug 友好 URL、自定义颜色、自动文章计数，支持按标签 / 分类筛选与搜索
- **单页 / 友链 / 轮播图 / 精选推荐**：一站式运营位管理，灵活排序与展示控制

### 🤖 AI 赋能
- **AI 流式写作**：SSE 实时输出，支持思考过程（thinking）回显
- **AI 润色 / 摘要 / SEO**：一键生成摘要、SEO 标题与描述
- **可编辑提示词模板**：所有 AI Prompt 可视化配置，支持重置默认值
- **AI 内容审核**：评论与留言自动机审，审核日志全程留痕

### 📊 数据洞察
- **实时阅读量**：详情页展示「累计 + 今日未聚合增量」，刷新即涨
- **PV / UV 统计**：异步聚合到日统计表，避免主表行锁；聚合水位线防停机丢数据
- **站点看板**：文章数、评论数、用户数、访问量一目了然
- **访问日志**：可追溯的访客行为记录

### 💬 互动社区
- **评论系统**：多级回复、审核机制、AI 机审
- **留言板**：独立留言通道，后台审核管理
- **邮件订阅**：访客一键订阅 / 退订，邮件通知
- **站内通知**：评论、回复实时提醒

### 🔐 安全可靠
- **JWT 双 Token**：access + refresh，无感续期
- **TOTP 二步验证**：超管动态码登录，时间容忍范围可配置
- **RBAC 权限**：admin / author / visitor 角色 + 权限点粒度，前后端双重校验
- **全局限流**：Throttler 防刷，请求 ID 全链路追踪
- **生产安全**：Swagger 文档生产默认禁用、异常信息全局脱敏、密码 bcrypt 加密

### 🎨 访客端体验
- **SSR 首屏**：服务端渲染，SEO 友好，加载飞快
- **亮色 / 暗色 / 跟随系统**：CSS 变量驱动，无闪烁主题切换
- **同源代理**：Nitro 将 `/api/**` 转发至后端，访客端与 API 同域，零跨域
- **响应式**：移动端 / 平板 / 桌面完美适配

---

## 🚀 快速开始

### 环境要求

- **Node.js** ≥ 20（开发验证：Node 26）
- **pnpm** ≥ 9
- **PostgreSQL** ≥ 14

### 三步启动

```bash
# 1. 准备环境变量（各子项目复制示例文件）
cp VibePressServer/.env.example VibePressServer/.env.development
cp VibePressAdmin/.env.example   VibePressAdmin/.env
cp VibePressSSR/.env.example     VibePressSSR/.env

# 2. 创建数据库后，安装依赖并初始化（seed 幂等，可重复执行）
pnpm install:all
cd VibePressServer && pnpm seed && cd ..

# 3. 三个终端分别启动
pnpm dev:server   # 后端    http://localhost:3003  (Swagger: /api/docs)
pnpm dev:admin    # 管理后台 http://localhost:5173
pnpm dev:ssr      # 访客端  http://localhost:3000
```

默认管理员账号来自 `VibePressServer/.env.development` 中的 `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD`（**生产必须覆盖**）。

### 访问入口

| 入口 | 地址 |
|---|---|
| 管理后台 | http://localhost:5173 |
| 访客端 | http://localhost:3000 |
| API 文档（仅非生产） | http://localhost:3003/api/docs |
| OpenAPI JSON | http://localhost:3003/api/docs-json |
| 健康检查 | http://localhost:3003/health |
| Sitemap | http://localhost:3000/sitemap.xml |
| Robots | http://localhost:3000/robots.txt |

---

## 🏗️ 技术栈

| 层 | 技术 | 说明 |
|---|---|---|
| **后端** | NestJS 10 · TypeORM · PostgreSQL · JWT · RBAC · Swagger · Schedule · Throttler | Headless API，端口 `3003` |
| **管理后台** | Vue 3 · Vite 6 · Element Plus · Pinia · Vue Router · Tiptap · Axios | 端口 `5173` |
| **访客端** | Nuxt 3 (SSR) · Vue 3 · Vue Router | 服务端渲染，端口 `3000` |
| **图像处理** | sharp | 自动生成 sm / md / lg / original 多尺寸 WebP |
| **AI** | OpenAI 兼容接口（可配置） | 流式 SSE 输出 |
| **部署** | Docker · docker-compose · PM2 · Nginx | 容器化 / 裸机均可 |

---

## 🧩 架构设计

### Headless 三层分离

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  VibePressSSR   │────▶│  VibePressServer │◀────│ VibePressAdmin  │
│  (Nuxt 3 SSR)   │     │  (NestJS API)    │     │  (Vue 3 SPA)    │
│  访客端 / SEO   │     │  业务逻辑 / 数据  │     │  内容管理后台    │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │                        │
        └──── Nitro 同源代理 ────┘   (/api/** → 后端，零跨域)
```

### 统计异步聚合（防刷 + 不丢数据）

```
访客上报 ──▶ visit_log（原始日志，IP+UA 10 分钟去重）
                  │
                  ▼  每 5 分钟定时任务
          post_daily（按日聚合 pv / uv）
                  │
                  ▼  幂等覆盖写
          post.views（回写主表累计值）
                  │
    详情页实时接口 = 累计 views + 今日未聚合增量
```

- **聚合水位线**：记录上次聚合位置，服务停机重启后从断点补聚合，不丢数据
- **全量覆盖聚合**：而非固定 2 天窗口，历史数据始终准确
- **时区统一**：全部日期边界走 PostgreSQL 内置函数，口径一致

### 媒体 UUID 化

- 同一张图片共享同一 UUID，通过 `/api/v1/getasset/:uuid?size=sm|md|lg|original` 按需取图
- 首次请求自动生成对应尺寸 WebP 缩略图并缓存磁盘
- 响应带 `Cache-Control: immutable`（1 年），CDN / Nginx 可直接缓存

### 定时任务

| 频率 | 任务 |
|---|---|
| 每分钟 | 检查并发布到期待发布文章 |
| 每 5 分钟 | 聚合访问统计 → 回写阅读量；重算分类 / 标签文章计数 |

---

## 📁 目录结构

```
VibePressPro/
├── docs/                          # 研发交付技术文档
├── VibePressServer/               # 后端（NestJS）
│   └── src/
│       ├── common/                # 全局：异常过滤、响应拦截、装饰器、中间件、TOTP
│       ├── config/                # 配置模块
│       ├── database/              # seed / schema-sync / 迁移脚本
│       ├── entities/              # TypeORM 实体（22 张表）
│       ├── health/                # 健康检查
│       ├── modules/               # 业务模块
│       │   ├── ai/                # AI 写作 / 润色 / 摘要 / SEO（SSE 流式）
│       │   ├── ai-audit/          # AI 内容审核日志
│       │   ├── asset/             # 媒体资源（UUID 化 + 缩略图）
│       │   ├── auth/              # 认证（JWT + TOTP + RBAC）
│       │   ├── comment/           # 评论
│       │   ├── featured/          # 精选推荐
│       │   ├── misc/              # 友链 / 单页 / 轮播图 / 留言 / 审计日志 / 敏感词
│       │   ├── post/              # 文章（含定时发布、全文搜索）
│       │   ├── search/            # 全文搜索（含标签匹配）
│       │   ├── setting/           # 站点动态配置
│       │   ├── statistic/         # 访问统计（异步聚合）
│       │   ├── taxonomy/          # 分类 / 标签
│       │   └── user/              # 用户 / 角色 / 权限
│       ├── tasks/                 # 定时任务
│       ├── app.module.ts
│       └── main.ts
├── VibePressAdmin/                # 管理后台（Vue 3 SPA）
│   └── src/
│       ├── views/                 # 页面：概览 / 文章 / 分类标签 / 评论 / 媒体 / 用户 / 配置 / 统计 / 友链单页 / 轮播图 / 精选 / 留言 / 审计
│       ├── components/            # RichEditor（Tiptap 封装）等
│       ├── stores/                # Pinia（用户 / 权限）
│       ├── directives/            # 权限指令、防自动填充
│       └── router/                # 路由 + 菜单 + 权限守卫
└── VibePressSSR/                  # 访客端（Nuxt 3 SSR）
    ├── pages/                     # 首页 / 文章详情 / 分类 / 标签 / 归档 / 搜索 / 单页
    ├── components/                # Hero / 轮播 / 精选 / 侧边栏 / 留言板
    ├── composables/               # API 封装、主题
    └── server/routes/             # sitemap.xml / robots.txt
```

---

## 🛠️ 本地开发

### 安装依赖

```bash
pnpm install:all
```

### 启动开发服务（三个终端）

```bash
pnpm dev:server   # http://localhost:3003
pnpm dev:admin    # http://localhost:5173
pnpm dev:ssr      # http://localhost:3000
```

### 数据库初始化

```bash
cd VibePressServer
pnpm seed         # 建表 + 灌种子数据（权限、角色、管理员、站点配置…），幂等可重复
```

### 生产构建

```bash
pnpm build:all
# Server: node VibePressServer/dist/main
# Admin : VibePressAdmin/dist  静态托管
# SSR   : cd VibePressSSR && pnpm start
```

---

## 🚢 部署

生产部署完整流程（数据库、PM2、Nginx、Docker、备份）见 **[`VibePressServer/DEPLOY.md`](VibePressServer/DEPLOY.md)**。

### Docker Compose 一键部署（参考）

```bash
# 编排后端 server（3008）与访客端 ssr（3009），数据库与反代用外部实例
docker compose up -d
```

### 生产安全须知

- `.env.production` 中务必设置 `NODE_ENV=production`（Swagger 文档生产默认禁用，防止 API 结构泄露）
- JWT 密钥、数据库密码必须使用强随机值
- `DATABASE_SYNCHRONIZE` 首次部署后建议改 `false`
- 所有敏感配置从 `.env.*` 读取，代码零硬编码；`.env.*` 已被 `.gitignore` 排除

---

## 📚 相关文档

- [`VibePressServer/DEPLOY.md`](VibePressServer/DEPLOY.md) — 标准部署流程
- [`docs/`](docs/) — 研发交付技术文档
- API 文档：启动后访问 `/api/docs`（仅非生产环境）

---

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feature/your-feature`
3. 提交改动：`git commit -m 'feat: your feature'`
4. 推送分支：`git push origin feature/your-feature`
5. 发起 Pull Request

提交前请确保：
- `pnpm build:all` 构建通过
- 遵循现有代码风格（TypeScript 严格模式、无 `any` 滥用）
- 不硬编码敏感配置，一律走 `.env.*`

---

## 📄 License

本项目基于 [MIT License](LICENSE) 开源，欢迎自由使用、修改与分发。

---

<div align="center">
<sub>用 ❤️ 打造 · VibePressPro — 让每一篇文字都被看见</sub>
</div>
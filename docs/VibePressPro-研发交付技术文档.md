# VibePressPro 现代化博客 / CMS 系统 研发交付技术文档

| 项目 | 内容 |
| --- | --- |
| 文档版本 | v1.0（评审稿，用于研发交付） |
| 编写日期 | 2026-11-17 |
| 适用范围 | VibePressServer / VibePressAdmin / VibePressSSR 三个子项目的设计、开发、测试、上线与验收 |
| 读者 | 后端、前端、测试、运维、项目负责人 |
| 文档状态 | 含【待确认】项，需在项目启动会（Kick-off）上逐条闭环后方可进入编码 |

> **文档使用说明**
> - 本文是"可以照着做"的交付文档，凡涉及配置、字段、接口、目录、命令均给出明确取值；因资料不足无法定论的内容，一律以 **【待确认-编号】** 标注，并在第 19 章汇总，禁止研发自行脑补。
> - 第 2 章记录了对参考资料的甄别结论与关键决策依据；与参考资料不一致之处均以本文正文为准，并说明取舍理由。
> - 所有密钥、数据库地址、账号密码等敏感信息一律从环境变量读取，代码中不得出现明文。文中出现的示例密码仅用于本地开发初始化，且必须通过 `.env` 注入。

---

## 目录

1. [需求范围与目标](#1-需求范围与目标)
2. [参考资料甄别、关键假设与决策依据](#2-参考资料甄别关键假设与决策依据)
3. [角色与核心用例](#3-角色与核心用例)
4. [总体架构](#4-总体架构)
5. [模块划分](#5-模块划分)
6. [业务流程](#6-业务流程)
7. [数据与模型设计](#7-数据与模型设计)
8. [接口与权限设计](#8-接口与权限设计)
9. [异常处理](#9-异常处理)
10. [日志与监控](#10-日志与监控)
11. [安全要求](#11-安全要求)
12. [性能要求](#12-性能要求)
13. [测试策略](#13-测试策略)
14. [部署](#14-部署)
15. [验收标准](#15-验收标准)
16. [交付物清单](#16-交付物清单)
17. [风险与待确认事项](#17-风险与待确认事项)
18. [附录](#18-附录)

---

## 1. 需求范围与目标

### 1.1 产品定位

VibePressPro 是一套**前后端分离、可自托管、SEO 友好**的现代化博客 / 内容管理系统（CMS），面向技术博主、团队技术站点与内容型产品。整体按 **Headless CMS** 思路设计：后端只输出 JSON，后台管理与访客端分别消费 API，访客端通过 Nuxt.js 服务端渲染（SSR）保证首屏内容与 SEO。

### 1.2 交付目标（可衡量）

| 编号 | 目标 | 验收口径 |
| --- | --- | --- |
| G1 | 三子项目可独立启动、协同工作 | 一条 `docker compose`（或本地脚本）拉起后，后台可登录发文，前台可见 |
| G2 | API 100% 接入 Swagger | `/api/docs-json` 中接口数量与第 8 章清单一致，每个接口有 `summary`、`tags`、请求/响应 DTO |
| G3 | 富文本 SSR | 前台文章页 `curl` 得到的 HTML 源码中包含正文文本（非空壳、非客户端注水占位） |
| G4 | 权限可控 | 任意 `user` 角色无法调用 `admin` 接口，返回 403；越权访问他人草稿返回 403 |
| G5 | 零明文敏感配置 | 全仓库 grep 不到数据库密码 / JWT 密钥 / 初始密码的硬编码字面量 |
| G6 | 单仓库统一管理 | 仓库根目录一个 `.git`，三个子项目各自拥有 `package.json` + `pnpm-lock.yaml` |

### 1.3 范围边界

**本期包含（In Scope）**

- 后端：认证鉴权、RBAC、用户、文章（含草稿/定时/私密/密码访问）、分类、标签、评论（审核）、媒体上传与图片处理、搜索、统计、站点配置、订阅与通知、友链、单页、运维工具、RSS、Webhook 骨架。
- 后台：完整管理界面，覆盖上述所有接口，含富文本编辑器与图片上传。
- 访客端：首页、列表、详情、分类/标签归档、搜索、关于等单页、评论、订阅，SSR + 响应式。
- 工程化：TypeScript、pnpm、统一响应/异常、日志、健康检查、单仓库、README、环境变量模板、数据库迁移与种子脚本。

**本期不包含（Out of Scope，标为待确认或后续迭代）**

- 第三方 OAuth 登录的具体提供商接入（仅保留路由与表结构，见【Q-05】）。
- 邮件/短信服务商的真实账号与配额（接口与模板预留，见【Q-06】）。
- Elasticsearch / Meilisearch 的部署与运维（首期用数据库方案，见【Q-03】）。
- 多租户、多语言国际化（i18n）、付费订阅等商业化能力。

### 1.4 需求优先级

- **P0（必须，阻塞上线）**：认证鉴权、RBAC、文章全流程、分类/标签、媒体上传、富文本 SSR、站点配置、统一响应/异常、前台核心页面、后台核心页面、部署与验收。
- **P1（重要，首个迭代内）**：评论与审核、搜索、统计、订阅、通知、友链、单页、RSS、运维工具、日志监控。
- **P2（增强，可排期）**：OAuth 第三方登录、Webhook 实际投递、搜索引擎替换、站内消息推送、文章点赞/收藏。

---

## 2. 参考资料甄别、关键假设与决策依据

> 参考资料：`参考资料/VibePressServer-API设计参考.md`（202 行）。整体质量较高、模块划分合理，本文以其 API 清单为基线。以下逐条说明甄别结论。

### 2.1 冲突与取舍

| 编号 | 参考资料表述 | 问题性质 | 本文决策 | 依据 |
| --- | --- | --- | --- | --- |
| D-01 | 权限标识混用 `public / user / admin` 与角色 `admin / author / visitor`；接口表又出现 `admin,author` | 概念冲突 | 统一为 **RBAC**：角色（role）与权限点（permission）分离；"public/user/admin"仅作为文档中的**访问级别速记**，实现层一律用 `@RequirePermission('xxx')` 权限点判定 | RBAC 是需求明确要求；权限点比角色更细，避免角色爆炸 |
| D-02 | 富文本"后端只存原始 Markdown / HTML，渲染交给 Nuxt"，但文章字段同时含 `markdown_content` 与 `html_content` | 自相矛盾 + SSR 风险 | 明确为**双字段**：`content_md` 为唯一真源（作者输入），`content_html` 为后端 sanitize 后的预渲染缓存；Nuxt 首屏直接使用 `content_html` 保证 SSR，客户端可选切换 Markdown 自渲染 | 需求要求"富文本务必在服务端渲染完成"；仅存 Markdown 会让 SSR 依赖 Node 端再次解析，增大首屏耗时与不一致风险 |
| D-03 | 初始化用户 `admin / 123456`；同时要求"禁止硬编码任何密钥、密码" | 直接冲突 | 初始账号密码通过 `SEED_ADMIN_PASSWORD` 环境变量注入，种子脚本读取；`.env.example` 中给出开发默认 `123456` 并注明**仅限本地**，生产必须覆盖。代码中零明文 | 同时满足"可测试"与"零硬编码"两条硬约束 |
| D-04 | `/health` 标记 public，且说明含"数据库、存储、邮件服务状态" | 信息泄露风险 | 拆为两个端点：`GET /health`（liveness，public，仅返回 `status: ok`）；`GET /health/ready`（readiness，需内网/监控权限，返回依赖明细） | 最小化对外暴露面，符合运维惯例 |
| D-05 | 媒体"后端仅返回资源 ID"，但上传接口又"返回 url、文件名、大小、mime" | 表述冲突 | 统一返回完整 `AssetDto`（含 `id` 与 `url`），文章通过 `coverAssetId` 关联；"仅返回 ID"理解为"文章表只存 ID" | 前端必须拿到 URL 才能回显，接口需自洽 |
| D-06 | 文章状态 `[draft/published/secret]` 与 `is_private`、`password`、`publish_at` 并存，语义重叠 | 模型冗余 | 采用 `status`（`draft`/`published`/`scheduled`/`archived`）+ `visibility`（`public`/`private`/`password`）+ `passwordHash` + `publishedAt` 四个正交字段 | 状态（生命周期）与可见性（访问控制）是两个维度，应解耦 |
| D-07 | 评论权限写 `public/user`，说明"可配置是否需要登录" | 不明确 | 由站点配置 `comment.requireLogin` 开关决定；默认 `true`（登录后评论），权限点由配置驱动而非写死 | 兼顾开放与防垃圾 |
| D-08 | 第三方登录 `GET /auth/oauth/{provider}` 同时承担"跳转+回调拿 openid" | 语义不清 | 拆为 `GET /auth/oauth/{provider}`（跳转）与 `GET /auth/oauth/{provider}/callback`（回调），路由保留，功能标 P2 | OAuth 标准流程需要两个端点 |

### 2.2 缺失与补充

| 编号 | 缺失内容 | 本文补充 |
| --- | --- | --- |
| D-09 | 未提供 RBAC 的实体结构 | 第 7 章新增 `role` / `permission` / `user_role` / `role_permission` 四表与全套种子数据 |
| D-10 | 未定义刷新令牌持久化与登出拉黑机制 | 新增 `refresh_token` 表，登出/重置密码时吊销 |
| D-11 | 未给出站点配置的具体 K-V 键 | 附录 A 给出完整配置键清单与默认值 |
| D-12 | 搜索方案三选一未定、高亮返回结构缺失 | 首期选数据库方案（见【Q-03】），第 8 章定义 `highlight` 返回结构 |
| D-13 | 无迁移/种子策略、无环境变量清单 | 第 7.7 节与附录 A 补齐 |
| D-14 | 无 SEO / sitemap / robots 约定（但 SSR 强依赖） | 第 5.4、8.15 节补齐 `sitemap.xml` / `robots.txt` 由 SSR 输出 |

### 2.3 关键假设

| 编号 | 假设 | 若不成立的影响 |
| --- | --- | --- |
| A-01 | 开发环境 PostgreSQL（连接信息见 VibePressServer/.env.*）网络可达，且账号具备建库建表权限 | 无法建表与运行迁移，需 DBA 授权或改用本地实例 |
| A-02 | 单机/单实例部署，媒体文件存本地磁盘并前置 Nginx 静态托管 | 多实例时需换对象存储（见【Q-04】） |
| A-03 | 三子项目在同一仓库分目录管理，根 `.git` 统一版本；每个子项目独立 `pnpm-lock.yaml` | 若要求独立发布节奏，需改多仓库 |
| A-04 | Server 监听 3003（与参考资料 `localhost:3003/api/docs-json` 一致）；Admin 5173；SSR 3000 | 端口可经环境变量调整，默认值如此 |
| A-05 | 团队统一 Node.js ≥ 20、pnpm ≥ 9、TypeScript ≥ 5.4 | 低版本会导致 Nuxt 3 / Nest 10 构建失败 |

---

## 3. 角色与核心用例

### 3.1 角色定义

| 角色 | 标识 | 说明 | 典型权限 |
| --- | --- | --- | --- |
| 超级管理员 | `admin` | 系统所有者，拥有全部权限点 | 全部 |
| 作者 | `author` | 可创作与管理**自己**的内容 | `post.create`、自有 `post.update/delete`、`tag.create`、`asset.upload` |
| 注册访客 | `visitor` | 可评论、收藏、接收通知 | `comment.create`、`notification.read` |
| 匿名访客 | （未登录） | 只读公开内容 | 公开接口 |

> 角色与权限点为多对多；`admin` 角色在种子数据中直接绑定 `*` 权限。细粒度资源归属通过**策略守卫**（如 `PostOwnershipGuard`）实现：作者仅能改自己文章，管理员不受限。

### 3.2 核心用例

| 用例 | 参与者 | 主流程 | 关键约束 |
| --- | --- | --- | --- |
| UC-01 登录 | 管理员/作者 | 输入账号密码 → 校验 → 签发 access/refresh token | 密码 bcrypt 校验；失败限流（见 11.3） |
| UC-02 创建并发布文章 | 作者/管理员 | 新建草稿 → 富文本编辑+传图 → 保存 → 设置分类标签 → 立即发布或定时 | 仅真源 `content_md` + 缓存 `content_html`；定时由任务队列触发 |
| UC-03 私密文章访问 | 匿名/注册访客 | 请求详情 → 命中 `visibility=password` → 提交密码 → 校验通过返回正文 | 密码加盐哈希；错误处理避免泄露文章内容 |
| UC-04 评论审核 | 管理员 | 访客提交评论（状态 pending）→ 后台审核 → 通过才前台可见 | 敏感词过滤 + 审核开关 |
| UC-05 媒体上传 | 作者/管理员 | 编辑器选图 → 上传 → 后端生成 ID、sharp 压缩多尺寸 → 返回 URL | 类型/大小白名单；图片生成 `sm/md/lg` |
| UC-06 访客阅读（SSR） | 匿名访客 | 请求文章 URL → Nuxt 服务端调 API → 渲染含正文的完整 HTML → 返回 | 正文必须出现在首屏 HTML（G3） |
| UC-07 站点配置 | 管理员 | 修改站名/SEO/评论开关等 → 批量保存 → 前台缓存刷新 | K-V 结构化，公开配置缓存 |
| UC-08 运维巡检 | 运维 | 调用 liveness/readiness → 查看日志与统计概览 | readiness 不对外网暴露 |

---

## 4. 总体架构

### 4.1 架构图

```mermaid
flowchart LR
  subgraph Clients
    A[浏览器-访客]
    B[浏览器-管理员/作者]
  end
  subgraph Apps
    SSR[VibePressSSR<br/>Nuxt 3 SSR :3000]
    Admin[VibePressAdmin<br/>Vue3 + ElementPlus :5173]
  end
  subgraph Backend
    API[VibePressServer<br/>NestJS :3003<br/>/api/v1]
  end
  subgraph Infra
    PG[(PostgreSQL)]
    FS[(本地磁盘<br/>媒体文件)]
    RD[(Redis<br/>可选-待确认Q02)]
  end

  A -->|HTTPS| SSR
  B -->|HTTPS| Admin
  SSR -->|服务端内部调用 /api/v1| API
  Admin -->|HTTP /api/v1| API
  API -->|TypeORM| PG
  API -->|sharp 读写| FS
  API -.缓存/限流/token黑名单.-> RD
  SSR -->|静态资源 URL| FS
```

### 4.2 技术栈

| 层 | 技术 | 版本基线 | 说明 |
| --- | --- | --- | --- |
| 后端框架 | NestJS | 10.x | 通过 `@nestjs/cli` 创建 |
| 后端语言 | TypeScript | 5.4+ | strict 模式 |
| ORM | TypeORM | 0.3.x | 迁移 + Entity |
| 数据库 | PostgreSQL | 14+ | 开发库地址见附录 A |
| 认证 | Passport + `@nestjs/jwt` | — | JWT access/refresh 双令牌 |
| 权限 | 自研 RBAC（Guard + Decorator） | — | 权限点 + 资源归属守卫 |
| API 文档 | `@nestjs/swagger` | 7.x | 全接口接入 |
| 参数校验 | `class-validator` + `class-transformer` | — | 全局 ValidationPipe |
| 图片处理 | `sharp` | 0.33+ | 多尺寸压缩 |
| 后台 | Vue 3 + Vite + Element Plus + Pinia + Vue Router + Axios | Vue 3.4+ | TypeScript |
| 富文本编辑器 | **Tiptap**（基于 ProseMirror） | 2.x | 选型依据见 5.2.4 |
| 前台 | Nuxt 3（SSR） | 3.11+ | TypeScript |
| 包管理 | pnpm | 9+ | 每子项目独立 lockfile |
| 日志 | `nestjs-pino` / Pino | — | 结构化 JSON 日志 |
| 定时任务 | `@nestjs/schedule` | 4.x | 定时发布/统计聚合 |

### 4.3 仓库与目录结构

单仓库根目录 `VibePressPro技术文档/`（即交付仓库根），一个 `.git` 统一管理：

```
VibePressPro技术文档/
├── .git/                       # 唯一 Git 仓库
├── .gitignore
├── README.md                   # 总说明、启动步骤、端口表
├── docs/                       # 本文档及后续设计稿
│   └── VibePressPro-研发交付技术文档.md
├── docker-compose.yml          # 一键拉起（PG + 三服务）【待确认-Q01】
├── VibePressServer/            # 独立 pnpm 项目
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── .env.example
│   ├── .env.development        # 不提交（.gitignore）
│   ├── .env.production         # 不提交
│   ├── src/
│   └── test/
├── VibePressAdmin/             # 独立 pnpm 项目
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── .env.example
│   └── src/
└── VibePressSSR/               # 独立 pnpm 项目
    ├── package.json
    ├── pnpm-lock.yaml
    ├── .env.example
    └── ...(Nuxt 3 结构)
```

> 初始化命令见 14.2。每个子项目**不使用** pnpm workspace 的 root lockfile 共享（需求明确"各自使用 pnpm"），但根目录提供统一脚本并行启动。

### 4.4 端口与环境

| 服务 | 开发默认端口 | 环境变量 | 说明 |
| --- | --- | --- | --- |
| VibePressServer | 3003 | `PORT` | Swagger: `/api/docs`；OpenAPI JSON: `/api/docs-json` |
| VibePressAdmin | 5173 | `VITE_PORT` | Vite dev server |
| VibePressSSR | 3000 | `NUXT_PORT` | Nuxt dev/server |

环境划分：`development`（本地，`.env.development`）、`production`（`.env.production`），由 `NODE_ENV` 切换加载对应文件；CI 使用独立测试库（见 13.4）。

---

## 5. 模块划分

### 5.1 VibePressServer（后端）

按"领域模块 + 公共层"组织，源码结构：

```
src/
├── main.ts                      # 启动、全局管道/过滤器/拦截器、Swagger
├── app.module.ts
├── common/
│   ├── decorators/              # @Public @RequirePermission @CurrentUser
│   ├── filters/                 # AllExceptionsFilter
│   ├── interceptors/            # ResponseInterceptor（统一包装）
│   ├── guards/                  # JwtAuthGuard PermissionGuard OwnershipGuard
│   ├── dto/                     # PaginationDto 等通用 DTO
│   └── utils/
├── config/                      # 配置加载与校验（env → ConfigService）
├── database/
│   ├── migrations/
│   └── seeds/                   # 角色/权限/admin 初始化
├── modules/
│   ├── auth/       ├── user/        ├── role/
│   ├── post/       ├── category/    ├── tag/
│   ├── comment/    ├── asset/       ├── search/
│   ├── statistic/  ├── setting/     ├── subscribe/
│   ├── notification/ ├── link/      ├── page/
│   ├── feed/       ├── webhook/     └── admin/
└── health/
```

每个模块内固定四件套：`*.module.ts` / `*.controller.ts` / `*.service.ts` / `dto/`（+ `entities/`）。Controller 只做路由与参数装饰，业务逻辑在 Service，数据访问经 TypeORM Repository（注入式），禁止在 Controller 写 SQL。

### 5.2 VibePressAdmin（后台）

```
src/
├── main.ts
├── App.vue
├── router/                      # 路由表 + 权限元信息 meta.permission
├── stores/                      # Pinia：user / permission / app / dict
├── api/                         # 按模块拆分：auth.ts post.ts ...
├── utils/
│   ├── request.ts               # Axios 封装（拦截器、token 刷新、错误提示）
│   └── auth.ts                  # token 存储
├── directives/                  # v-permission 按钮级权限
├── layout/                      # 后台整体布局（侧边栏/顶栏/面包屑）
├── views/
│   ├── login/
│   ├── dashboard/
│   ├── post/                    # 列表、编辑（富文本）、分类、标签
│   ├── comment/                 # 审核
│   ├── media/                   # 资源管理
│   ├── user/                    # 用户与角色
│   ├── setting/                 # 站点配置
│   ├── statistic/               # 统计
│   └── ...                      # 友链、单页、订阅、通知、审计日志
└── components/                  # 通用组件（上传、富文本封装、分页表格）
```

**5.2.4 富文本编辑器选型决策（Tiptap）**

| 候选 | 结论 | 理由 |
| --- | --- | --- |
| Tiptap | **选用** | 基于 ProseMirror，扩展性强、Vue 3 官方集成好、可输出 HTML+JSON、便于插入自定义图片节点并直连上传接口 |
| wangEditor / TinyMCE | 备选 | 开箱即用但定制与 SSR 缓存对接不如 Tiptap 灵活 |
| 纯 Markdown 编辑器 | 不选 | 需求强调"美观大方"的图文混排，纯 MD 受众有限 |

编辑器产出 HTML 与 Markdown 的机制：编辑器内容为 HTML（Tiptap `getHTML()`），保存时由后端统一 sanitize 生成 `content_html` 并（用 `turndown`）转换为 `content_md` 作为真源；前端上传图片走 `/api/v1/asset/upload`，把返回 URL 插入编辑器。

### 5.3 VibePressSSR（访客端）

Nuxt 3 结构（App Router 风格 `pages/` + `server/`）：

```
VibePressSSR/
├── nuxt.config.ts               # SSR 开启、runtimeConfig、SEO 基础
├── app.vue
├── pages/
│   ├── index.vue                # 首页
│   ├── post/[slug].vue          # 文章详情（SSR 核心）
│   ├── category/[slug].vue
│   ├── tag/[slug].vue
│   ├── search.vue
│   ├── archive.vue
│   └── page/[slug].vue          # 单页（关于等）
├── components/                  # PostCard / CommentTree / Toc / SiteHeader...
├── composables/                 # usePost / useSetting（useAsyncData 封装）
├── server/
│   ├── api/                     # sitemap.xml / robots.txt / feed 代理
│   └── utils/api.ts             # 服务端内部调用后端的 $fetch 封装
└── assets/                      # 全局样式、主题变量（响应式 + 浅色主题）
```

**关键实现约定（保证 G3）**：文章详情使用 `useAsyncData` 在**服务端**调用后端详情接口，将 `contentHtml` 通过 `v-html` 输出（内容已在后端 sanitize）；`nuxt.config.ts` 中确保 `ssr: true`，禁止对该页使用 `<ClientOnly>` 包裹正文。SEO 用 `useSeoMeta()` 输出 `title/description/og:*`；`sitemap.xml` 在 `server/api` 生成。

### 5.4 模块依赖矩阵

| 依赖方 → 被依赖 | post | category | tag | comment | asset | user/role | setting |
| --- | --- | --- | --- | --- | --- | --- | --- |
| post | — | 分类归属 | 多对多 | 评论数 | 封面/正文图 | 作者 | — |
| comment | 所属文章 | — | — | 父子回复 | — | 评论人 | 审核开关 |
| search | 检索源 | — | — | — | — | — | — |
| SSR | 消费 | 消费 | 消费 | 消费/提交 | 图片 URL | — | 消费公开配置 |
| Admin | 管理 | 管理 | 管理 | 审核 | 管理 | 管理 | 管理 |

---

## 6. 业务流程

### 6.1 登录与鉴权流程

```mermaid
sequenceDiagram
  participant C as 客户端
  participant A as AuthService
  participant J as JwtService
  participant DB as PostgreSQL
  C->>A: POST /auth/login {account,password}
  A->>DB: 按用户名/邮箱查用户（含角色权限）
  A->>A: bcrypt.compare(password, hash)
  alt 校验失败
    A-->>C: 401 INVALID_CREDENTIALS
  else 校验成功
    A->>J: 签发 access_token(2h) + refresh_token(7d)
    A->>DB: 持久化 refresh_token（哈希 + 过期时间）
    A-->>C: 200 {accessToken, refreshToken, user}
  end
  C->>A: 业务请求 Header: Authorization: Bearer <access>
  A->>A: JwtAuthGuard 验签 + PermissionGuard 校验权限点
  A-->>C: 业务数据 / 403 FORBIDDEN
```

**令牌策略**：access_token 有效期 2 小时；refresh_token 有效期 7 天、一次性（刷新后作废旧令牌）；登出或重置密码时吊销该用户全部 refresh_token。刷新接口 `POST /auth/refresh` 使用 refresh_token 换取新令牌对。

### 6.2 文章创建 → 发布 → 定时流程

```mermaid
flowchart TD
  S1[新建草稿 POST /post] --> S2[Tiptap 编辑 + 图片上传]
  S2 --> S3[保存 PUT /post/:id<br/>后端 sanitize→content_html<br/>turndown→content_md]
  S3 --> D{发布方式}
  D -->|立即| P1[PATCH 状态=published<br/>publishedAt=now]
  D -->|定时| P2[PATCH 状态=scheduled<br/>设置 publishedAt]
  D -->|继续草稿| P3[保持 draft]
  P2 --> T[定时调度器每分钟扫描<br/>scheduled 且 publishedAt<=now]
  T --> P1
  P1 --> R[SSR 缓存/站点 sitemap 触发更新]
```

### 6.3 评论审核流程

访客提交 `POST /comment` → 敏感词过滤 → 依 `comment.requireLogin` 决定是否要求登录 → 依 `comment.autoApprove` 决定状态：`approved`（直接可见）或 `pending`（待审）→ 管理员 `PATCH /comment/:id/review` 通过/驳回 → 前台列表只返回 `approved`。被 @ 的用户生成通知。

### 6.4 媒体上传与图片处理流程

客户端上传 → 校验 MIME 白名单与大小（单图默认 ≤ 10MB【可配】）→ 生成资源 ID → 原始文件落盘 → 若为图片用 `sharp` 生成 `sm/md/lg` 三档 WebP → 写 `asset` 表 → 返回 `{id, url, thumbnails:{sm,md,lg}}` → 编辑器插入 URL。删除资源为软删除，定时任务清理无引用文件。

### 6.5 SSR 首屏渲染流程

浏览器请求 `/post/:slug` → Nuxt 中间件解析 slug → `useAsyncData` 在服务端 `$fetch` 后端 `GET /post/:slug`（内部走服务间网络，带可选内部签名【待确认-Q07】）→ 得到 `contentHtml` → 模板 `v-html` 渲染 + `useSeoMeta` 输出 meta → 返回完整 HTML。客户端注水后加载评论等交互组件（评论也可 SSR 首屏）。

---

## 7. 数据与模型设计

### 7.1 ER 概览

```mermaid
erDiagram
  USER ||--o{ POST : authors
  USER }o--|| ROLE : "via user_role"
  ROLE }o--|| PERMISSION : "via role_permission"
  CATEGORY ||--o{ POST : contains
  POST }o--o{ TAG : "via post_tag"
  POST ||--o{ COMMENT : has
  COMMENT ||--o{ COMMENT : replies
  POST }o--|| ASSET : "cover"
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o{ NOTIFICATION : receives
  POST ||--o{ STAT_POST_DAILY : counted_by
```

### 7.2 通用字段约定

所有业务表包含：`id`（`bigserial` 主键）、`createdAt`、`updatedAt`（`@CreateDateColumn`/`@UpdateDateColumn`）、`deletedAt`（`@DeleteDateColumn`，可软删表）。所有时间用 `timestamptz`，统一 UTC 存储、展示层转本地时区。布尔字段以 `is`/`has` 前缀。

### 7.3 核心实体字段设计

**7.3.1 文章 `post`（重点，字段务必完整）**

| 字段 | 类型 | 约束/默认 | 说明 |
| --- | --- | --- | --- |
| id | bigint | PK | — |
| title | varchar(200) | NOT NULL | 标题 |
| slug | varchar(220) | NOT NULL, UNIQUE | SEO 友好 URL，后台可编辑，发布后变更需 301【待确认-Q08】 |
| summary | varchar(500) | 可空 | 摘要，空则从正文截取 |
| contentMd | text | NOT NULL | **Markdown 真源** |
| contentHtml | text | NOT NULL | **sanitize 后的 HTML 缓存**，SSR 直接消费 |
| coverAssetId | bigint | 可空, FK→asset | 封面 |
| authorId | bigint | NOT NULL, FK→user | 作者 |
| categoryId | bigint | 可空, FK→category | 分类 |
| status | enum | NOT NULL, 默认 `draft` | `draft`/`published`/`scheduled`/`archived` |
| visibility | enum | NOT NULL, 默认 `public` | `public`/`private`/`password` |
| passwordHash | varchar(100) | 可空 | visibility=password 时的加盐哈希 |
| publishedAt | timestamptz | 可空 | 发布时间 / 定时发布时间 |
| isTop | boolean | 默认 false | 置顶 |
| allowComment | boolean | 默认 true | 单篇评论开关 |
| views | int | 默认 0 | 阅读量（异步累加，见注意事项） |
| likes | int | 默认 0 | 点赞（P2） |
| wordCount | int | 默认 0 | 字数，保存时计算 |
| readingMinutes | int | 默认 1 | 预估阅读分钟 |
| seoTitle | varchar(200) | 可空 | 覆盖站点默认 SEO |
| seoDescription | varchar(500) | 可空 | — |
| metaJson | jsonb | 默认 `{}` | 扩展元数据预留 |
| createdAt/updatedAt/deletedAt | timestamptz | — | 通用 |

索引：`UNIQUE(slug)`；`INDEX(status, publishedAt DESC)`（公开列表）；`INDEX(authorId, status)`（"我的文章"）；`INDEX(categoryId)`；GIN 索引用于搜索（若用 `to_tsvector`，见【Q-03】）。

> **views 一致性说明**：详情页 `POST /stat/post/:id/view` 上报后写入统计明细表，由定时任务（每 5 分钟）聚合回写 `post.views`；列表页读 `post.views` 为最终一致，详情页可实时读统计表。避免高并发下对主表频繁 UPDATE 行锁。

**7.3.2 其他实体（摘要）**

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `user` | username, email, passwordHash, nickname, avatarAssetId, status(active/disabled), bio | 用户主体 |
| `role` | code, name, description | `admin`/`author`/`visitor` + 自定义 |
| `permission` | code, description | 如 `post.create`、`post.update:own`、`post.update:any` |
| `user_role` / `role_permission` | 外键对 | 多对多关联表 |
| `refresh_token` | userId, tokenHash, expiresAt, revokedAt | 令牌吊销 |
| `category` | name, slug, parentId(树形), sort, description, coverAssetId | 支持多级 |
| `tag` | name, slug, color | 扁平标签 |
| `post_tag` | postId, tagId | 多对多 |
| `comment` | postId, userId, parentId, content, status(pending/approved/rejected), ip, agent, mentionedUserIds | 树形回复 |
| `asset` | originalName, storedName, mime, size, width, height, path, thumbnails(jsonb), uploadedBy | 媒体 |
| `setting` | key, value(jsonb), group, isPublic | K-V 配置 |
| `stat_post_daily` | postId, date, pv, uv | 日聚合 |
| `stat_visit_log` | path, ip, ua, userId, visitedAt | 访问明细 |
| `notification` | userId, type, payload(jsonb), isRead | 站内通知 |
| `subscriber` | email, token, status(active/unsubscribed) | 邮件订阅 |
| `link` | name, url, logo, description, sort | 友链 |
| `page` | title, slug, contentHtml, contentMd, seo... | 独立单页 |
| `audit_log` | operatorId, action, target, detail(jsonb), ip | 操作审计 |
| `sensitive_word` | word, level | 敏感词库 |

### 7.4 数据完整性

- 删除分类前校验是否有关联文章（参考资料要求），非空则拒绝或迁移，避免脏数据。
- 删除标签解除 `post_tag` 关联；删除文章/评论/资源走软删除。
- 文章与标签的关联写入放在同一事务内（参考资料"事务处理"要求）。

### 7.5 数据库迁移与种子

- 使用 TypeORM migration：开发环境可开启 `synchronize: false`（**生产必须 false**，开发也建议 false 仅用 migration，避免结构漂移）。
- 迁移文件纳入版本库，按时间命名；上线流程：备份 → 执行 migration → 冒烟测试。
- 种子脚本 `npm run seed`（读取环境变量）：
  1. 建角色 `admin`/`author`/`visitor` 与全部权限点并绑定；
  2. 建管理员用户，密码取 `SEED_ADMIN_PASSWORD`（开发默认 `123456`），绑定 `admin` 角色；
  3. 写入默认站点配置（附录 A）。
- 种子脚本必须**幂等**（存在则跳过/更新），可重复执行。

---

## 8. 接口与权限设计

### 8.1 全局约定

- **路由前缀**：`/api/v1`（参考资料规范）。Swagger UI `/api/docs`，OpenAPI JSON `/api/docs-json`。
- **统一响应包装**（ResponseInterceptor）：所有成功响应包装为：
  ```json
  { "code": 0, "msg": "ok", "data": { }, "timestamp": 1700000000000 }
  ```
  分页 `data` 统一为 `{ "list": [], "total": 0, "page": 1, "pageSize": 20 }`。
- **错误码**：业务失败由全局异常过滤器返回 `{ code, msg, data: null, timestamp }`，`code` 非 0（约定 4 位业务码，见 9.3）。HTTP 状态码与业务码同时遵循语义（401/403/404/422/429/500）。
- **参数校验**：全局 `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`。

### 8.2 Swagger 接入要求（对应目标 G2）

1. `main.ts` 中用 `SwaggerModule.createDocument` + `SwaggerModule.setup('api/docs', ...)`，并暴露 `/api/docs-json`。
2. 每个 Controller 加 `@ApiTags('文章')`，每个接口加 `@ApiOperation({ summary })`；需要鉴权的加 `@ApiBearerAuth('access-token')`。
3. 所有请求/响应 DTO 用 `@ApiProperty` 标注（含 `example`、`description`、`required`），使 docs-json 可被 Admin 直接对接。
4. 认证接口标注 `@ApiResponse({ status: 401 })` 等；分页接口用通用 `PaginatedDto<T>`。
5. 验收脚本比对：`/api/docs-json` 的 `paths` 数量 ≥ 第 8.4 节清单数量。

### 8.3 RBAC 权限点与接口映射

权限点命名 `资源.动作[:范围]`，范围 `own`（自己）/ `any`（任意）。示例：

| 权限点 | 含义 | 持有角色 |
| --- | --- | --- |
| `post.create` | 建文章 | admin, author |
| `post.update:own` | 改自己文章 | author |
| `post.update:any` | 改任意文章 | admin |
| `post.delete:any` | 删文章 | admin |
| `post.top` | 置顶 | admin |
| `comment.review` | 审核评论 | admin |
| `asset.upload` | 上传 | admin, author |
| `setting.write` | 改配置 | admin |
| `user.manage` | 管用户/角色 | admin |

> 守卫顺序：`JwtAuthGuard`（验 token）→ `PermissionGuard`（查权限点）→ `OwnershipGuard`（资源归属，仅 `:own` 场景）。用 `@Public()` 跳过鉴权。

### 8.4 全量 API 清单

> 权限列使用 D-01 的访问级别速记（public / user / admin,author），实现以 8.3 权限点为准。所有路径省略前缀 `/api/v1`。

#### 8.4.1 认证 Auth
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 账号密码登录 | POST | `/auth/login` | public | 返回 access/refresh token |
| 刷新令牌 | POST | `/auth/refresh` | public | refresh 换令牌对，旧 refresh 作废 |
| 登出 | POST | `/auth/logout` | user | 吊销当前 refresh_token |
| 邮箱验证码 | POST | `/auth/captcha/email` | public | 找回密码/注册，依赖邮件服务【Q-06】 |
| 重置密码 | POST | `/auth/password/reset` | public | 验证码 + 新密码，吊销全部令牌 |
| 修改密码 | PUT | `/auth/password` | user | 旧密码 + 新密码 |
| 第三方登录跳转 | GET | `/auth/oauth/:provider` | public | P2【Q-05】 |
| 第三方回调 | GET | `/auth/oauth/:provider/callback` | public | P2 |
| 当前用户信息 | GET | `/auth/me` | user | 头像/昵称/权限点 |

#### 8.4.2 用户 User
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 用户注册 | POST | `/user/register` | public | 受 `user.allowRegister` 配置开关控制 |
| 用户分页列表 | GET | `/user` | admin | — |
| 用户详情 | GET | `/user/:id` | public | 隐藏邮箱/手机等敏感字段 |
| 更新自身资料 | PUT | `/user` | user | 昵称/简介/头像 |
| 管理员更新用户 | PUT | `/user/:id` | admin | 改角色、禁用 |
| 删除用户 | DELETE | `/user/:id` | admin | 软删除 |

#### 8.4.3 文章 Post
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 公开文章列表 | GET | `/post` | public | 分页/分类/标签/排序；自动过滤非 public 与非 published |
| 文章详情 | GET | `/post/:id` | public+ | 私密/密码文章校验；草稿仅作者/admin |
| 创建文章 | POST | `/post` | admin,author | 默认 draft |
| 修改文章 | PUT | `/post/:id` | admin,author | 作者限自己（OwnershipGuard） |
| 删除文章 | DELETE | `/post/:id` | admin,author | 软删除 |
| 置顶/取消 | PATCH | `/post/:id/top` | admin | — |
| 定时发布设置 | PATCH | `/post/:id/schedule` | admin,author | 设 publishedAt + status=scheduled |
| 我的文章 | GET | `/post/own` | admin,author | 含草稿，分页 |

> 公开列表支持 `?page&pageSize&categoryId&tagId&sort=latest|hot|top&keyword`。详情私密访问走 `POST /post/:id/unlock` 提交密码，成功后下发短期访问凭证（实现细节见【Q-09】）。

#### 8.4.4 分类 / 标签
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 分类列表（树形+计数） | GET | `/category` | public | — |
| 新增分类 | POST | `/category` | admin | — |
| 修改分类 | PUT | `/category/:id` | admin | — |
| 删除分类 | DELETE | `/category/:id` | admin | 校验关联文章 |
| 标签列表（含计数） | GET | `/tag` | public | — |
| 创建标签 | POST | `/tag` | admin,author | 发文可自动新建 |
| 修改标签 | PUT | `/tag/:id` | admin | — |
| 删除标签 | DELETE | `/tag/:id` | admin | 解除关联 |

#### 8.4.5 评论 Comment
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 文章评论列表 | GET | `/comment?postId=` | public | 树形/平铺，仅 approved |
| 发表评论 | POST | `/comment` | public/user | 受 `comment.requireLogin`、`autoApprove`、敏感词控制 |
| 回复评论 | POST | `/comment/:id/reply` | public/user | — |
| 删除评论 | DELETE | `/comment/:id` | admin/作者 | 软删除 |
| 审核评论 | PATCH | `/comment/:id/review` | admin | 通过/驳回 |
| 批量审核 | PATCH | `/comment/batch/review` | admin | — |

#### 8.4.6 媒体 Asset
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 文件上传 | POST | `/asset/upload` | admin,author | 单/批量；返回 AssetDto |
| 资源列表 | GET | `/asset` | admin,author | 分页 |
| 获取资源 | GET | `/asset/:id` | public | 图片支持 `?size=sm|md|lg` |
| 删除资源 | DELETE | `/asset/:id` | admin,author | 软删除 |

#### 8.4.7 搜索 Search
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 全文搜索 | GET | `/search?q=` | public | 返回 `{list,total,...,highlight}`，highlight 为 `{postId, field, fragments[]}` |
| 重建索引 | POST | `/search/reindex` | admin | 数据库方案下为重建 GIN 索引/物化视图【Q-03】 |

#### 8.4.8 统计 Statistic
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 上报阅读 | POST | `/stat/post/:id/view` | public | IP+UA 短时去重防刷 |
| 单篇统计 | GET | `/stat/post/:id` | public | pv/uv |
| 站点概览 | GET | `/stat/site` | admin | 总访问/今日/文章数/评论数 |
| 访问日志 | GET | `/stat/log` | admin | 分页 |

#### 8.4.9 配置 / 订阅 / 通知
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 公开配置 | GET | `/setting/public` | public | SSR 用，带缓存 |
| 全部配置 | GET | `/setting` | admin | — |
| 批量更新配置 | PUT | `/setting` | admin | 变更后清缓存 |
| RSS Feed | GET | `/feed/rss` | public | 返回 `application/rss+xml` |
| 邮件订阅 | POST | `/subscribe/email` | public | 双重确认【Q-06】 |
| 取消订阅 | POST | `/subscribe/unsubscribe` | public | token 校验 |
| 我的通知 | GET | `/notification` | user | 分页 |
| 标记已读 | PATCH | `/notification/:id/read` | user | — |

#### 8.4.10 友链 / 单页 / 运维 / Webhook
| 接口 | 方法 | 路由 | 权限 | 说明 |
| --- | --- | --- | --- | --- |
| 友链列表/增/改/删 | GET/POST/PUT/DELETE | `/link`、`/link/:id` | public / admin | CRUD |
| 单页列表/详情 | GET | `/page`、`/page/:slug` | public | — |
| 单页增/改/删 | POST/PUT/DELETE | `/page`、`/page/:id` | admin | — |
| 数据备份 | POST | `/admin/backup` | admin | 导出，返回下载地址 |
| 清理无用资源 | POST | `/admin/asset/clean` | admin | — |
| 健康检查（liveness） | GET | `/health` | public | 仅 `{status:"ok"}` |
| 就绪检查（readiness） | GET | `/health/ready` | 内网/监控 | 依赖明细（D-04） |
| 审计日志 | GET | `/admin/audit-log` | admin | 分页 |
| 敏感词库 | GET/POST/PUT | `/admin/sensitive` | admin | — |
| 文章变更钩子 | POST | `/webhook/post` | 密钥鉴权 | P2【Q-10】 |

### 8.5 Admin / SSR 接口对接覆盖要求

- Admin 的 `src/api/` 必须覆盖 8.4 全部接口（除 P2 可留桩），每个接口一个强类型函数，DTO 与后端对齐。
- SSR 仅需消费 public 接口 + 评论提交 + 订阅；`useAsyncData` 封装统一走 `server/utils/api.ts`，服务端内部 baseURL 走环境变量 `API_INTERNAL_URL`，不暴露给浏览器。

---

## 9. 异常处理

### 9.1 全局异常过滤器

`AllExceptionsFilter implements ExceptionFilter`，捕获所有异常，统一出口。分类处理：

| 异常类型 | 处理 | 日志级别 |
| --- | --- | --- |
| `HttpException`（含 401/403/404/422） | 取 `getStatus()` 与 `getResponse()`，映射业务码 | warn |
| 业务异常 `BizException(code,msg)` | 直接返回 code/msg | warn |
| 参数校验 `BadRequestException` | 汇总 `class-validator` 错误字段返回 | warn |
| 未知异常 / DB 错误 | 返回 `500 INTERNAL_ERROR`，msg 统一为"服务器内部错误" | error（带堆栈，脱敏） |

**绝不**向客户端泄露堆栈、SQL、内部路径；错误日志中记录 requestId 便于追踪（requestId 由中间件生成并写入响应头 `X-Request-Id`）。

### 9.2 异常码规范（4 位）

| 段 | 范围 | 含义 |
| --- | --- | --- |
| 通用 | 1000–1099 | 参数错误、限流、未知错误 |
| 认证 | 2000–2099 | 凭证无效、令牌过期、验证码错误 |
| 权限 | 3000–3099 | 无权限、资源归属不符 |
| 业务 | 4000–4999 | 各模块具体错误（如文章未找到、密码错误、分类非空） |

常用示例：`1001` 参数校验失败；`1009` 请求过于频繁；`2001` 账号或密码错误；`2002` 令牌已过期；`3001` 无权限；`3002` 仅能操作自己的资源；`4001` 文章不存在；`4002` 访问密码错误。

### 9.3 前端/SSR 处理

- Axios 响应拦截器：`code===0` 放行；`2002`（令牌过期）触发刷新令牌重试一次，失败则跳登录；其余 `ElMessage.error(msg)`。
- SSR：`useAsyncData` 捕获错误后渲染友好错误页（404 用 `createError({statusCode:404})`），避免 500 白屏。

---

## 10. 日志与监控

### 10.1 日志分层

| 类型 | 内容 | 落地 |
| --- | --- | --- |
| 访问日志 | method/path/status/耗时/IP/UA/requestId | Pino 结构化 JSON，按天滚动 |
| 错误日志 | 异常堆栈 + 上下文（脱敏） | 独立文件 + 告警 |
| 业务/审计日志 | 管理员删改文章、配置变更（写 `audit_log` 表） | 数据库 + 后台可查 |
| SQL 日志 | 仅开发环境开启 TypeORM logging | 开发环境 |

### 10.2 结构化日志字段

`{ time, level, requestId, method, path, status, durationMs, userId, ip, msg }`。禁止记录密码、令牌、身份证等敏感字段（中间件对 `password/token/authorization` 字段脱敏）。

### 10.3 监控与告警

- 健康检查：`/health`（liveness）、`/health/ready`（readiness，检查 DB / 存储 / 邮件连通性）。
- 关键指标：API QPS、P95 延迟、错误率、登录失败率、队列积压（定时发布）、磁盘占用（媒体）。
- 告警规则（建议）：错误率 > 5% 持续 5 分钟；P95 > 1s；磁盘 > 85%。具体告警通道【待确认-Q11】。

---

## 11. 安全要求

### 11.1 认证与会话

- 密码用 `bcrypt`（cost ≥ 10）哈希，禁止明文/可逆加密。
- JWT 密钥从 `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` 读取，长度 ≥ 32 字节，生产与开发不同。
- refresh_token 存哈希值；登出/改密/重置吊销令牌。
- 令牌不落 localStorage 时优先考虑 HttpOnly Cookie（若采用，需 CSRF 防护）——具体方案【待确认-Q12】。

### 11.2 输入与存储安全

- 富文本必须 sanitize（白名单标签/属性，去除 `<script>`、`onerror`、`javascript:` 等），使用 `sanitize-html` 或 `DOMPurify`（Node 端）。这是 XSS 防护的关键，SSR `v-html` 前必须完成。
- SQL 注入：统一用 TypeORM 参数化查询，禁止字符串拼接 SQL。
- 上传安全：MIME + 扩展名双白名单、文件大小限制、图片重新编码（sharp 破坏潜在恶意载荷）、存储路径不可执行、文件名随机化。

### 11.3 限流与防刷

- 登录、注册、验证码、评论、搜索、上传接口接入限流（如 `@nestjs/throttler`）：登录按 IP + 账号维度，例如 5 次/分钟。
- 阅读量上报按 IP+UA 短时去重（如 5 分钟内同一文章不计）。

### 11.4 权限与暴露面

- 默认拒绝：`@Public()` 显式放行；所有管理接口默认需鉴权 + 权限点。
- 资源归属校验：作者对文章/评论的写操作必须过 OwnershipGuard。
- readiness、备份、审计等敏感接口限制内网或 admin。
- CORS 白名单配置，生产不允许 `*`。
- 依赖安全：定期 `pnpm audit`，及时修补高危漏洞。

### 11.5 密钥管理（对应目标 G5）

- 所有敏感配置集中在 `.env.*`（不提交），通过 `ConfigService` + Joi/class-validator 启动时校验必填项缺失即 fail-fast。
- `.gitignore` 排除 `.env`、`*.local`、密钥文件；仓库只保留 `.env.example`。
- CI 加入扫描步骤：grep 硬编码密码/密钥字面量，命中则失败。

---

## 12. 性能要求

| 指标 | 目标 | 措施 |
| --- | --- | --- |
| 公开列表接口 P95 | < 300ms | 索引、分页上限（pageSize ≤ 50）、避免深分页 |
| 文章详情 SSR 首屏 | TTFB < 500ms | 服务端内部直连、内容预渲染缓存、CND【Q-04】 |
| 图片加载 | 首屏图 WebP + 懒加载 | sharp 多尺寸 + `<img loading="lazy">` |
| 数据库 | 连接池（pool 10–20） | 慢查询日志，N+1 用 QueryBuilder/联表消除 |
| 缓存 | 站点配置、热门文章、分类标签缓存 | Redis 或进程内缓存（见【Q-02】），配置变更主动失效 |
| 并发 | 读多写少 | 读接口可加 HTTP 缓存头；静态资源长缓存 |

> 性能验收须在测试环境用 k6/ autocannon 压测并留存报告（见 13.5）。

---

## 13. 测试策略

### 13.1 分层

| 层级 | 工具 | 覆盖重点 |
| --- | --- | --- |
| 单元测试 | Jest（Nest 默认）/ Vitest（前端） | Service 业务逻辑、DTO 校验、工具函数；覆盖率 ≥ 70% 核心模块 |
| 集成测试 | Jest + Testcontainers/测试库 | 模块间协作、数据库读写、权限守卫 |
| E2E（API） | Supertest | 全接口冒烟、鉴权链路、错误码、Swagger 一致性 |
| E2E（UI） | Playwright | 登录→发文→前台可见、响应式、SSR 源码含正文 |
| 性能 | k6 / autocannon | 关键接口压测 |
| 安全 | 手工 + `pnpm audit` | XSS 注入、越权、上传恶意文件 |

### 13.2 关键测试用例（验收级）

- TC-01 未登录访问 admin 接口 → 401；普通 author 调 admin 接口 → 403。
- TC-02 作者改他人文章 → 403；改自己文章 → 200。
- TC-03 新建含 `<script>alert(1)</script>` 的文章 → `contentHtml` 中脚本被清除。
- TC-04 定时文章在设定时间前不可见，到点后公开可见。
- TC-05 密码文章错误密码不返回正文，正确密码可解锁。
- TC-06 上传非图片伪装扩展名 → 拒绝；正常图片生成三档缩略图。
- TC-07 `curl` 前台文章页源码包含正文文本（G3）。
- TC-08 `/api/docs-json` 接口数量与清单一致，每个有 summary（G2）。
- TC-09 全仓库无明文密码/密钥（G5）。
- TC-10 敏感配置缺失时服务启动失败（fail-fast）。

### 13.3 测试数据

- 种子数据提供 admin/author/visitor 各一号及示例文章，供测试与演示。
- 每个测试用例自清理，避免相互依赖。

### 13.4 测试环境

独立测试数据库（如 `vibepress_test`），CI 中通过 `NODE_ENV=test` 加载 `.env.test`，每次跑测试前重建库结构并灌种子。

### 13.5 准出标准

P0 用例 100% 通过；无 P0/P1 缺陷遗留；性能报告达标；安全用例无高危项。

---

## 14. 部署

### 14.1 部署拓扑

```mermaid
flowchart LR
  Net[公网] --> Nginx
  Nginx -->|/api → :3003| API[VibePressServer]
  Nginx -->|/ → :3000| SSR[VibePressSSR]
  Nginx -->|/admin → :5173 构建后静态| Admin[VibePressAdmin dist]
  Nginx -->|/uploads 静态| FS[(媒体磁盘)]
  API --> PG[(PostgreSQL)]
```

> 生产环境 Admin 用 Vite 构建为静态资源由 Nginx 托管，不走 dev server；SSR 用 `nuxt build && nuxt start` 常驻进程；Server 用 `nest build` 后 `node dist/main`。进程守护用 PM2 或 systemd（具体【待确认-Q13】）。

### 14.2 初始化与启动步骤（研发可执行）

```bash
# 1) 创建三子项目（在仓库根目录执行）
npx @nestjs/cli new VibePressServer --package-manager pnpm --language ts --strict
cd VibePressServer && pnpm add @nestjs/swagger @nestjs/typeorm typeorm pg @nestjs/jwt @nestjs/passport passport passport-jwt class-validator class-transformer nestjs-pino sharp @nestjs/schedule @nestjs/throttler && cd ..
pnpm create vite@latest VibePressAdmin -- --template vue-ts
cd VibePressAdmin && pnpm add element-plus pinia vue-router axios @tiptap/vue-3 @tiptap/starter-kit && cd ..
pnpm dlx nuxi@latest init VibePressSSR

# 2) 各子项目安装依赖（各自生成 pnpm-lock.yaml）
for d in VibePressServer VibePressAdmin VibePressSSR; do (cd "$d" && pnpm install); done

# 3) 配置环境变量：复制 .env.example 为 .env.development / .env.production 并填写

# 4) 数据库迁移与种子（在 Server 目录）
cd VibePressServer && pnpm migration:run && pnpm seed && cd ..

# 5) 启动（三个终端或根目录脚本）
cd VibePressServer && pnpm start:dev      # :3003
cd VibePressAdmin && pnpm dev             # :5173
cd VibePressSSR && pnpm dev               # :3000
```

> 注意：上述依赖清单为基线，实际以各模块实现增补；`@nestjs/cli` 创建时若目录已存在需先清空。

### 14.3 环境配置加载

`ConfigModule.forRoot({ envFilePath: [`.env.${NODE_ENV}`, '.env'], isGlobal: true })`，Joi 校验必填项（DB、JWT 密钥、SEED_ADMIN_PASSWORD 等）。生产 `NODE_ENV=production`。

### 14.4 上线流程

1. 备份数据库（`/admin/backup` 或 pg_dump）；
2. 合并代码 → CI 跑测试与构建 → 产物打包；
3. 灰度/停机执行 migration；
4. 依次重启 Server → SSR → Admin 静态资源刷新；
5. 冒烟测试（登录、发文、前台可见、健康检查）；
6. 观察监控 30 分钟；
7. 异常则回滚（见 14.5）。

### 14.5 回滚

- 代码：保留上一版本产物，切回并重启。
- 数据库：migration 需提供对应 `down`，回滚到上一版本 schema；重大变更先恢复备份。

### 14.6 反向代理 / frp 内网穿透下的真实 IP 与限流（重要坑点）

**场景**：最终部署在无公网 IP 的机器上，通过 frp 内网穿透（或前置 Nginx / CDN）绑定域名对外提供服务。所有公网流量先到云服务器的 frps，再经内网隧道转发到本机 frpc，最后到达 VibePressServer。

**坑点 1：不配置 `trust proxy` 会导致限流误触发、误伤正常用户**

- 项目在 `app.module.ts` 全局注册了 `ThrottlerGuard`（默认 `ttl: 60000, limit: 100`，即每分钟 100 次），其限流身份标识（tracker）取的是 Express 的 `request.ip`。
- 后端默认**不**信任代理时，`request.ip` 取的是 TCP 直连对端 IP——在 frp 架构下永远是 frpc 那一端的固定 IP（通常是 `127.0.0.1` 或内网 IP）。
- 后果：**所有真实用户被识别为同一个 IP，共享每分钟 100 次的全局配额**。访客稍多（一个页面加载会并发请求详情/统计/评论/配置等多个接口）就会突破 100 次，导致**全站用户集体收到 429**，表现为站点突然打不开、频繁报错。登录接口另有 `@Throttle({ limit: 10 })` 的更严限额，共享 IP 下意味着全站每分钟只能登录 10 次。
- 该问题在内网穿透的小博客上初期流量小不易察觉，用户量上来后必然爆发，属于上线前必须闭环的项。

**坑点 2：真实 IP 全线失真（不止限流）**

项目中以下位置均依赖 `req.ip`，未配置 `trust proxy` 时拿到的全是 frpc 的 IP：

| 位置 | 用途 | 失真后果 |
| --- | --- | --- |
| 全局 `ThrottlerGuard` | 限流身份识别 | 误触发 429（见坑点 1） |
| `statistic.service` `COUNT(DISTINCT ip)` | 文章 / 站点 UV 统计 | UV 恒为 1，统计完全失真 |
| 访问日志 `stat_visit_log.ip` | 访问明细 | IP 全相同 |
| 评论 / 留言 `ip` 字段 | 发言溯源 | 无法追溯真实来源 |
| 审计日志 `audit_log.ip` | 管理操作溯源 | 无法定位操作来源 |

**解决办法（已在代码中落地，部署时按环境配置即可）**

1. **frp 端使用 HTTP 类型代理**（`type = http`，而非裸 tcp），frp 会在转发请求时自动追加 `X-Forwarded-For` 头，记录真实客户端 IP。
2. **后端已默认开启 `trust proxy = 1`**（见 `main.ts` 的 `app.set('trust proxy', ...)`，通过环境变量 `TRUST_PROXY` 控制，默认 `1`）。Express 会改为从 `X-Forwarded-For` 的可信一跳取真实 IP，`@nestjs/throttler` 随之按真实用户独立计数，统计 / 审计 / 评论的 IP 也会一并恢复正常（它们都走同一个 `req.ip`）。
3. **`TRUST_PROXY` 取值规则**：
   - frp / Nginx 单跳反向代理 → 保持 `1`（默认，推荐）；
   - 多层代理（如 CDN → Nginx → 后端）→ 按实际代理层数设置；
   - 后端直接监听公网、无任何代理 → 设为 `0` 或 `false`，避免信任客户端伪造的 `X-Forwarded-For`。
   - ⚠️ **不要设为 `true`（信任所有）**：`X-Forwarded-For` 可被客户端伪造，`true` 会接受任意伪造值。由于后端只经 frp 暴露、本身不直连公网，`1`（只信任直连的那一跳 frpc）是安全的——攻击者无法绕过 frp 直连后端，伪造的头会被 frp 覆盖，取可信一跳得到的仍是真实 IP。

**验证方法**：部署完成后，用公网域名访问任意接口一次，查看：
- 启动日志中 `trust proxy: ...` 打印值是否符合预期；
- 数据库 `stat_visit_log.ip` 或审计日志中记录的 IP 是否为你自己的公网 IP（而非 `127.0.0.1` / 内网 IP）。是，则说明配置生效；否，需检查 frp 是否为 http 模式及 `TRUST_PROXY` 跳数是否正确。

**相关环境变量**：`TRUST_PROXY`（见 `VibePressServer/.env.example`，默认 `1`）。

---

## 15. 验收标准

### 15.1 功能验收（逐项打勾）

- [ ] 三子项目可独立启动并协同；一条命令可拉起（G1）。
- [ ] 登录/登出/刷新令牌/改密全流程可用；初始 admin 用环境变量密码可登录。
- [ ] RBAC：author 不能进管理页、不能改他人文章；admin 全权限。
- [ ] 文章草稿/发布/定时/置顶/私密密码访问全部可用。
- [ ] 分类（树形）、标签、文章关联正确；删除分类有非空校验。
- [ ] 富文本编辑器可图文混排、上传图片、生成多尺寸缩略图。
- [ ] 评论发表/回复/审核/敏感词过滤可用。
- [ ] 搜索、统计、站点配置、订阅、通知、友链、单页、RSS 可用。
- [ ] Admin 覆盖全部接口；SSR 页面（首页/详情/归档/搜索/单页）齐全且响应式适配移动端。
- [ ] 富文本 SSR：文章页 HTML 源码含正文（G3）。

### 15.2 工程与质量验收

- [ ] Swagger 全接口接入，`/api/docs-json` 数量与清单一致（G2）。
- [ ] 统一响应包装与全局异常过滤器生效，错误码规范一致。
- [ ] 无硬编码敏感信息（G5）；敏感配置缺失时启动失败。
- [ ] 单仓库单 `.git`，三子项目各有 `pnpm-lock.yaml`（G6）。
- [ ] 单元测试覆盖率达标；E2E/性能/安全用例通过；无遗留 P0/P1 缺陷。
- [ ] 日志结构化、健康检查可用、监控告警通道打通。
- [ ] 部署文档可执行，冒烟测试通过，回滚演练成功。

### 15.3 验收流程

研发自测 → 测试出具测试报告 → 产品/负责人按 15.1/15.2 逐项验收 → 签署验收单 → 上线。**任一 P0 未通过即不验收。**

---

## 16. 交付物清单

| 类别 | 交付物 | 位置/说明 |
| --- | --- | --- |
| 代码 | VibePressServer 源码 | `VibePressServer/`，含模块、迁移、种子、测试 |
| 代码 | VibePressAdmin 源码 | `VibePressAdmin/`，含 API 封装、页面、富文本 |
| 代码 | VibePressSSR 源码 | `VibePressSSR/`，含页面、SSR 数据层、SEO |
| 配置 | 环境变量模板 | 三个子项目各 `.env.example` |
| 配置 | 部署编排 | `docker-compose.yml`、Nginx 配置样例、PM2 配置【Q13】 |
| 文档 | 本技术文档 | `docs/VibePressPro-研发交付技术文档.md` |
| 文档 | 总 README | 根目录 `README.md`（启动/端口/目录说明） |
| 文档 | API 文档 | Swagger 在线（`/api/docs`）+ 导出 JSON |
| 数据 | 迁移脚本 + 种子脚本 | `VibePressServer/src/database/` |
| 测试 | 测试用例与报告 | 各项目 `test/` + 测试报告、性能报告 |
| 运维 | 日志/监控/告警配置 | 日志配置、告警规则说明 |

---

## 17. 风险与待确认事项

### 17.1 风险登记

| 编号 | 风险 | 影响 | 缓解 |
| --- | --- | --- | --- |
| R1 | 开发库网络不通或权限不足（A-01） | 阻塞开发 | Kick-off 当天验证连通性与 DDL 权限，必要时申请或改本地实例 |
| R2 | 富文本 XSS / SSR 不一致（D-02） | 安全 + SEO | 后端统一 sanitize，TC-03/TC-07 强校验 |
| R3 | views 高并发行锁 | 性能 | 异步聚合（7.3.1） |
| R4 | 初始密码泄露 | 安全 | 仅开发默认值，生产强制覆盖，代码零明文 |
| R5 | 依赖第三方（邮件/搜索）未定导致返工 | 进度 | 提前闭环 Q-03/Q-06，接口层做抽象隔离 |

### 17.2 待确认事项汇总（Kick-off 必须逐条闭环）

| 编号 | 待确认项 | 影响 | 建议默认 | 责任人 |
| --- | --- | --- | --- | --- |
| Q-01 | 是否采用 docker-compose 一键部署 | 部署方式 | 采用（附手动脚本） | 运维 |
| Q-02 | 是否提供 Redis（缓存/限流/令牌黑名单） | 性能与实现 | 有则用 Redis，无则进程内缓存降级 | 运维/后端 |
| Q-03 | 搜索方案：DB 全文 / ES / Meilisearch | 架构与运维 | 首期 DB 方案，保留切换接口 | 后端/负责人 |
| Q-04 | 媒体存储：本地磁盘 / 对象存储 + CDN | 扩展性与性能 | 首期本地 + Nginx | 运维 |
| Q-05 | OAuth 第三方登录的提供商与凭据 | 功能范围 | 首期仅保留路由（P2） | 产品 |
| Q-06 | 邮件服务商（SMTP）账号、验证码/订阅策略 | 注册/通知功能 | 接口预留，参数化配置 | 产品/运维 |
| Q-07 | SSR→Server 是否需内部签名鉴权 | 安全 | 内网调用 + 可选签名 | 后端 |
| Q-08 | slug 变更后是否做 301 重定向 | SEO | 建议做，需前台路由记录旧 slug | 前端 |
| Q-09 | 密码文章解锁凭证的具体机制 | 安全实现 | 短期签名 token（如 30 分钟） | 后端 |
| Q-10 | Webhook 是否首期实现及密钥分发 | 范围 | 首期仅骨架（P2） | 负责人 |
| Q-11 | 监控告警通道（邮件/钉钉/企业微信） | 运维 | 待定 | 运维 |
| Q-12 | 令牌存储：localStorage vs HttpOnly Cookie | 安全 | 默认 Bearer + 内存/安全存储 | 前端/安全 |
| Q-13 | 进程守护：PM2 / systemd / K8s | 部署 | PM2（单机） | 运维 |

> 上表编号与正文各处【Q-xx】引用一致；闭环后请更新本文并将状态改为"已确认"。

---

## 18. 附录

### 附录 A：环境变量清单（`.env.example` 模板）

**VibePressServer/.env.example**
```ini
NODE_ENV=development
PORT=3003
# 数据库（开发环境示例值；生产必须替换）
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=your-db-password
DATABASE_NAME=vibepress
DATABASE_SYNCHRONIZE=false
# JWT 密钥（生产必须用强随机值，≥32字节）
JWT_ACCESS_SECRET=replace-with-random-access-secret
JWT_ACCESS_TTL=2h
JWT_REFRESH_SECRET=replace-with-random-refresh-secret
JWT_REFRESH_TTL=7d
# 初始管理员（仅本地测试；生产强制覆盖）
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=123456
# 媒体存储
UPLOAD_DIR=./uploads
UPLOAD_MAX_SIZE_MB=10
# CORS
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
# 可选 Redis（无则进程内降级）
REDIS_URL=
REDIS_ENABLED=false
# 邮件（Q-06）
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
```
> 上述数据库地址/密码/初始密码为**开发环境给定值**，仅通过环境变量注入；不得写入代码库。生产环境 `.env.production` 必须使用不同凭据并纳入密钥管理。

**VibePressAdmin/.env.example**
```ini
VITE_PORT=5173
VITE_API_BASE_URL=http://localhost:3003/api/v1
```

**VibePressSSR/.env.example**
```ini
NUXT_PORT=3000
# 浏览器可见
NUXT_PUBLIC_SITE_URL=http://localhost:3000
NUXT_PUBLIC_API_BASE_URL=http://localhost:3003/api/v1
# 仅服务端，内部直连后端
API_INTERNAL_URL=http://127.0.0.1:3003/api/v1
API_INTERNAL_TOKEN=
```

### 附录 B：站点配置默认键（setting 表）

| key | 默认值 | 公开 | 说明 |
| --- | --- | --- | --- |
| `site.name` | VibePressPro | 是 | 站点名 |
| `site.description` | 一个现代化的博客 | 是 | 描述 |
| `site.logoAssetId` | null | 是 | Logo |
| `site.icp` | "" | 是 | 备案信息 |
| `site.social` | `{}` | 是 | 社交链接 |
| `post.pageSize` | 10 | 是 | 列表分页 |
| `comment.requireLogin` | true | 是 | 评论需登录 |
| `comment.autoApprove` | false | 否 | 评论自动放行 |
| `comment.sensitiveFilter` | true | 否 | 敏感词过滤 |
| `user.allowRegister` | false | 是 | 开放注册 |

### 附录 C：命名与规范

- 代码风格：ESLint + Prettier，统一 2 空格、单引号、分号（以各项目配置为准）。
- 数据库命名：表名 snake_case（TypeORM entity 用 camelCase 属性 + 显式列名）；索引 `idx_表_字段`，唯一索引 `uk_表_字段`。
- 提交规范：Conventional Commits（`feat:`/`fix:`/`docs:` 等）。
- 分支：`main`（生产）、`develop`（开发）、`feature/*`、`fix/*`。

### 附录 D：本文档与参考资料的对应关系

参考资料 15 个模块 + 配套底层能力已全部纳入本文第 8 章接口清单；第 2 章逐条记录了对参考资料的甄别、取舍与补充。本文在参考资料基础上新增了 RBAC 实体、环境变量规范、SSR SEO、测试/部署/验收/风险等交付必需内容。

---

> **文档结束**。请各责任人在 Kick-off 上确认第 17.2 节待确认项后，移除文中的【待确认】标记并更新版本至 v1.0 正式版。
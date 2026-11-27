# VibePressServer 标准部署流程

本文档描述如何将 VibePressPro 后端服务从零部署到一台新的 Linux 服务器（PostgreSQL + NestJS）。

---

## 一、环境要求

| 组件 | 最低版本 | 说明 |
|---|---|---|
| Node.js | 18+ | 建议 LTS |
| PostgreSQL | 13+ | 关系型数据库 |
| npm / pnpm | - | 包管理器 |

---

## 二、安装依赖

### 2.1 安装 Node.js

```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# 验证
node -v
npm -v
```

### 2.2 安装 PostgreSQL

```bash
# Ubuntu/Debian
sudo apt install -y postgresql postgresql-contrib

# 启动并设置开机自启
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

---

## 三、创建数据库与用户

```bash
# 切换到 postgres 用户
sudo -u postgres psql
```

在 `psql` 交互终端中执行：

```sql
-- 创建业务用户
CREATE USER vibepress WITH PASSWORD 'your-strong-password';

-- 创建数据库
CREATE DATABASE vibepress_prod OWNER vibepress;

-- 授权
GRANT ALL PRIVILEGES ON DATABASE vibepress_prod TO vibepress;

-- 退出
\q
```

> **安全建议**：生产环境务必使用强密码，且限制该用户仅能访问 `vibepress_prod` 库。

---

## 四、配置环境变量

```bash
cd VibePressServer

# 从示例复制生产环境配置
cp .env.example .env.production
```

编辑 `.env.production`，**以下字段必须修改**：

```env
# ===== 基本运行 =====
NODE_ENV=production
PORT=3003

# ===== 数据库 =====
DATABASE_HOST=127.0.0.1
DATABASE_PORT=5432
DATABASE_USER=vibepress
DATABASE_PASSWORD=your-strong-password
DATABASE_NAME=vibepress_prod
DATABASE_SYNCHRONIZE=true          # 首次部署设 true 自动建表；稳定后建议改 false
DATABASE_LOGGING=false

# ===== JWT（生产必须改为强随机值，>=32 字节）=====
JWT_ACCESS_SECRET=<openssl rand -hex 32 的输出>
JWT_ACCESS_TTL=2h
JWT_REFRESH_SECRET=<另一个 openssl rand -hex 32 的输出>
JWT_REFRESH_TTL=7d

# ===== 初始管理员账号（仅首次 seed 生效）=====
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=your-admin-password
SEED_ADMIN_EMAIL=admin@yourdomain.com

# ===== 媒体存储 =====
UPLOAD_DIR=./uploads
UPLOAD_MAX_SIZE_MB=20

# ===== CORS（允许访问的前端域名，逗号分隔）=====
CORS_ORIGINS=https://yourdomain.com,https://admin.yourdomain.com

# ===== 超管 TOTP 时间容忍（分钟）=====
TOTP_TIME_TOLERANCE=1
```

**生成随机密钥的命令**：

```bash
openssl rand -hex 32
```

---

## 五、安装项目依赖

```bash
cd VibePressServer
npm install
```

---

## 六、建表与灌种子数据

项目已内置种子脚本 `src/database/seed.ts`，覆盖以下**系统强依赖数据**：

- 权限点（19 项）
- 角色（admin / author / visitor）
- 超级管理员账号
- 站点默认配置（site.name、post.pageSize 等）
- 敏感词示例、友链分组与示例友链

> 脚本是**幂等**的：已存在的数据不会重复插入，管理员密码不会被覆盖，可多次执行。

### 6.1 一键执行（建表 + 灌数据）

```bash
NODE_ENV=production npm run seed
```

### 6.2 分步执行（更清晰）

```bash
# 仅同步表结构
NODE_ENV=production npm run schema:sync

# 灌种子数据
NODE_ENV=production npm run seed
```

执行成功后会输出：

```
数据库连接成功，开始写入种子数据...
已创建管理员账号: admin
种子数据写入完成 ✅
```

---

## 七、构建与启动

### 7.1 构建

```bash
npm run build
```

### 7.2 启动

```bash
# 前台启动（调试用）
NODE_ENV=production npm run start:prod

# 后台启动（推荐用 pm2，见下一节）
```

---

## 八、使用 PM2 守护进程（推荐）

```bash
# 安装 pm2
sudo npm install -g pm2

# 启动服务
cd VibePressServer
NODE_ENV=production pm2 start dist/main.js --name vibepress-server

# 查看状态 / 日志
pm2 status
pm2 logs vibepress-server

# 设为开机自启
pm2 startup
pm2 save
```

---

## 九、Nginx 反向代理（推荐）

媒体资源统一通过 `/api/v1/getasset/<uuid>` 接口由后端查库后流式返回（响应带 1 年 `immutable` 缓存头），生产环境建议用 Nginx 统一处理 HTTPS，并对该路径开启缓存或前置 CDN 以减少后端数据库查询。

### 9.1 Nginx 配置示例

```nginx
server {
    listen 80;
    server_name api.yourdomain.com;

    # 媒体资源：可由 Nginx 直接缓存（或前置 CDN 回源到此处）
    # 后端已返回 Cache-Control: immutable，CDN 命中后不会再请求后端
    location /api/v1/getasset/ {
        proxy_pass http://127.0.0.1:3003;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_valid 200 30d;
    }

    # API 与 Swagger
    location / {
        proxy_pass http://127.0.0.1:3003;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 9.2 重载配置

```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## 十、验证部署

```bash
# 健康检查
curl http://127.0.0.1:3003/health

# 登录获取 token（验证管理员账号）
curl -X POST http://127.0.0.1:3003/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"your-admin-password"}'

# 访问 Swagger 文档（生产环境默认禁用，见下方说明）
# 浏览器打开 http://127.0.0.1:3003/api/docs
```

> **Swagger 生产安全**：`/api/docs` 与 `/api/docs-json` 在 `NODE_ENV=production` 时默认禁用，避免对外暴露 API 结构。行为由 `SWAGGER_ENABLED` 控制：留空按环境推断（production 关、其它开），设 `true`/`false` 强制覆盖。生产环境若需临时调试可在 `.env.production` 设 `SWAGGER_ENABLED=true`，调试结束务必改回或删除。

---

## 十一、数据库备份与恢复

### 11.1 备份

```bash
# 备份为自定义格式（推荐，支持选择性恢复）
pg_dump -U vibepress -d vibepress_prod -F c -f vibepress_backup_$(date +%Y%m%d).dump

# 备份为 SQL 脚本
pg_dump -U vibepress -d vibepress_prod -F p -f vibepress_backup_$(date +%Y%m%d).sql
```

建议加入 crontab 自动每日备份：

```bash
# 编辑定时任务
crontab -e

# 每天凌晨 3 点备份
0 3 * * * pg_dump -U vibepress -d vibepress_prod -F c -f /backup/vibepress_$(date +\%Y\%m\%d).dump
```

### 11.2 恢复

```bash
# 从 .dump 恢复（先确保目标库为空）
pg_restore -U vibepress -d vibepress_prod -c vibepress_backup_20261118.dump

# 从 .sql 恢复
psql -U vibepress -d vibepress_prod -f vibepress_backup_20261118.sql
```

### 11.3 跨机器迁移开发数据到生产

```bash
# 开发机导出（替换为开发库的实际用户名/主机）
pg_dump -U <dev-user> -h <dev-host> -d vibepress_dev -F c -f dev_data.dump

# 拷贝到生产机后导入
pg_restore -U vibepress -d vibepress_prod --no-owner --no-acl dev_data.dump
```

---

## 十二、表结构变更管理

首期可使用 `synchronize: true` 自动同步表结构。系统功能稳定后，**建议切换到 TypeORM Migration**，原因：

- `synchronize` 在字段类型变更时可能丢失数据
- 迁移脚本有版本历史，可回滚
- 团队协作时结构变更可追溯

### 切换步骤

```bash
# 1. 生成首次迁移（基于当前 entity）
npm run typeorm migration:generate -- -d src/database/data-source.ts src/database/migrations/init

# 2. 执行迁移
npm run typeorm migration:run -- -d src/database/data-source.ts

# 3. .env.production 中关闭 synchronize
DATABASE_SYNCHRONIZE=false
```

> 注：当前项目暂未集成 migration 命令，如需使用需先配置 `data-source.ts` 并在 `package.json` 中添加 scripts。

---

## 十三、升级已有数据库（图片 UUID 化迁移）

从旧版本升级时，历史资源以「每个缩略图独立随机文件名 + `/uploads/xxx` 直链」形式存储。新版本改为「同一张图共享同一 UUID，通过 `/api/v1/getasset/:uuid` 取图」。升级时需执行一次性迁移脚本：

```bash
cd VibePressServer

# 建议先备份
pg_dump -U vibepress -d vibepress_prod -F c -f before_uuid_migration.dump

# 执行迁移：补全 asset.uuid、统一磁盘文件名（uuid.ext / uuid_sm.webp 等）、
# 并把 post/page/banner/link/comment 等内容中的旧 URL 替换为新格式
NODE_ENV=production npm run migrate:asset-uuid

# 重启服务
pm2 restart vibepress-server
```

脚本是**幂等**的，重复执行不会损坏数据。迁移后：
- 新访问地址：`/api/v1/getasset/<uuid>?size=sm|md|lg|original`（默认 md）
- 旧接口 `/api/v1/asset/:id` 仍可用，会 302 重定向到新地址
- SSR 端已配置 `/api/v1/getasset/**` 代理转发到后端，无需额外 Nginx 规则即可正常显示图片

> 全新部署无需执行此脚本，直接 `npm run seed` 即可，新上传的资源自动使用新格式。

---

## 十四、常见问题

### Q1：启动时报 `password authentication failed for user "vibepress"`

检查 `.env.production` 中 `DATABASE_PASSWORD` 是否与创建用户时一致。同时确认 PostgreSQL 的 `pg_hba.conf` 允许密码认证。

### Q2：SSR 端图片不显示

- 图片以 `/api/v1/getasset/<uuid>` 形式存储，由 SSR 的 Nitro 代理转发到后端
- 确认 SSR 端 `.env` 中 `UPLOADS_PROXY_TARGET` 指向后端地址（默认 `http://127.0.0.1:3003`）
- 直接访问后端 `http://后端:3003/api/v1/getasset/<uuid>?size=md` 应能返回图片，若 404 说明资源未迁移或文件丢失
- 历史数据升级需先执行 `npm run migrate:asset-uuid`

### Q3：执行 seed 时提示表不存在

确认 `DATABASE_SYNCHRONIZE=true`，seed 脚本内部会先建表。或先单独执行 `npm run schema:sync`。

### Q4：修改了管理员密码后再次执行 seed，密码被重置了吗？

不会。seed 脚本中管理员账号已存在时**不会覆盖密码**，只会确保绑定 admin 角色。

---

## 十五、部署检查清单

- [ ] Node.js >= 18 已安装
- [ ] PostgreSQL 已安装并运行
- [ ] 数据库用户与库已创建
- [ ] `.env.production` 已配置（JWT 密钥、DB 密码、管理员密码）
- [ ] `npm install` 已执行
- [ ] `npm run seed` 已执行，管理员可登录
- [ ] `npm run build` 构建成功
- [ ] PM2 守护进程已启动
- [ ] Nginx 反向代理已配置（可选）
- [ ] HTTPS 证书已配置（可选，推荐）
- [ ] 数据库备份定时任务已配置
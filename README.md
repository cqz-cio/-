# 外贸营销邮件批量发送 SaaS

第一版目标是实现稳定、可控、安全的批量邮件发送 MVP。

## 技术栈

- Frontend: Vue 3 + Vite + TypeScript
- Backend: NestJS + TypeScript
- Database: PostgreSQL + Prisma
- Queue: Redis + BullMQ
- Mail: nodemailer

## 本地启动

### 1. 启动本地 SQL 和 Redis

项目提供 Docker Compose 配置，用于本地测试 PostgreSQL 和 Redis 持久化能力。

首次准备环境变量：

```text
Copy-Item .env.example .env
```

启动并等待 PostgreSQL / Redis 就绪：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\dev-services.ps1
```

也可以只做短时健康检查：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\check-services.ps1
```

初始化数据库表结构：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\db-migrate.ps1
```

也可以使用根目录 npm 脚本：

```text
npm run services:up
npm run services:check
npm run db:migrate
```

前端开发环境默认通过 Vite 代理访问后端，`.env` 中保持：

```text
VITE_API_BASE_URL=/api
```

Docker volume 会保留本地测试数据。需要清空本地数据库和 Redis 时执行：

```text
npm run services:reset
```

### 2. 启动后端和前端

后端和前端建议分别开两个 PowerShell 窗口运行：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\dev-backend.ps1
```

```text
powershell -ExecutionPolicy Bypass -File .\scripts\dev-frontend.ps1
```

也可以手动运行：

```text
cd backend
npm install
npm run start:dev
```

```text
cd frontend
npm install
npm run dev
```

## 验证

```text
powershell -ExecutionPolicy Bypass -File .\scripts\verify.ps1
```

如果由 agent 执行命令，必须给外层命令设置超时；启动类检查脚本也必须使用内部超时，避免长时间占用终端。

短时启动检查，不会常驻占用终端。前端检查使用生产构建产物启动临时静态服务：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\check-backend-start.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\check-frontend-start.ps1
```

`check-frontend-start.ps1` 只验证已有 `frontend/dist` 是否可访问；请先执行 `npm run build` 或 `scripts\verify.ps1` 生成生产构建产物。

账号鉴权接口短时流程检查：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\check-auth-flow.ps1
```

## 文档

## 当前实现阶段

当前已接入 MVP 核心链路的基础模块：

- 登录、注册、当前用户鉴权
- 发信邮箱 SMTP 测试、测试邮件、授权码加密保存
- 收件人导入、校验、去重、分组
- 邮件模板创建、列表、变量预览
- 发送任务创建、逐封明细、暂停、继续、停止、失败导出
- 退订名单和黑名单维护，创建任务和发送前会跳过或拦截

发送任务模块提供 `processDueItems(now?)` 作为可恢复调度入口。当前还未接入常驻 BullMQ Worker，后续可以在此基础上增加独立 worker 进程。

现在后端已提供独立发送 worker 入口。构建后可在单独终端运行：

```text
cd backend
npm run build
npm run start:worker
```

worker 会按 `SEND_WORKER_INTERVAL_MS` 轮询待发送明细，默认 5000ms。它是常驻进程，开发代理验证时不要直接在前台长时间执行，应优先使用构建和短时测试验证。

SMTP 测试会校验服务商证书链。Windows 本机或企业网络环境下，如果 Node 默认 CA 无法验证 `smtp.qq.com` 等邮箱服务商证书，后端需要使用系统证书库启动。项目自带的后端开发脚本、`npm run start`、`npm run start:dev`、短时启动检查、`start:prod` 和 `start:worker` 已默认启用 `--use-system-ca`。

## 账号数据存储

当前账号模块支持两种仓库：

```text
AUTH_REPOSITORY=memory
AUTH_REPOSITORY=prisma
```

默认使用 `memory`，适合没有本地 PostgreSQL 时跑测试和接口流程。配置好 PostgreSQL 和 `DATABASE_URL` 后，可以切换为 `prisma` 并执行 Prisma migration。

除账号模块外，发信邮箱、收件人、模板、发送任务、退订名单和黑名单默认使用 Prisma 持久化。运行完整业务链路前请配置：

```text
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mail_saas
JWT_SECRET=replace-with-jwt-secret
SMTP_SECRET_KEY=replace-with-32-byte-or-longer-secret
UNSUBSCRIBE_SECRET=replace-with-unsubscribe-secret
SEND_WORKER_INTERVAL_MS=5000
```

生产环境不得使用默认开发密钥。`NODE_ENV=production` 时，如果缺失 `JWT_SECRET`、`SMTP_SECRET_KEY` 或仍使用 `dev-secret-change-me`，服务会拒绝启动相关安全服务。

Prisma 常用命令：

```text
cd backend
npx prisma format
npx prisma generate
npm run prisma:migrate
```

也可以使用项目脚本：

```text
powershell -ExecutionPolicy Bypass -File .\scripts\db-generate.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\db-migrate.ps1
```

`db-migrate.ps1` 需要先配置 `DATABASE_URL`，例如：

```text
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mail_saas"
```

如果 Windows 上 `npx prisma generate` 报 `query_engine-windows.dll.node` rename 权限错误，通常是 Node/Prisma 引擎文件被占用；关闭相关 Node 进程或重启终端后再执行。

开发前请阅读：

- `AGENTS.md`
- `外贸营销邮件批量发送SaaS开发技术文档.md`
- `MVP开发任务拆分.md`
- `技术栈与项目架构决策.md`
- `数据库表结构设计.md`
- `任务状态机与发送调度设计.md`
- `API接口设计.md`
- `本地开发与验收测试指南.md`

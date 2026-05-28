# Project Bootstrap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the initial `backend/` and `frontend/` project skeleton for the email marketing SaaS MVP.

**Architecture:** Use simple frontend/backend separation. `backend/` will be a NestJS TypeScript API foundation with health check, environment validation, Prisma/BullMQ/nodemailer dependencies prepared, and future Worker entry points reserved. `frontend/` will be a Vue 3 + Vite + TypeScript admin foundation with routing and API client placeholders.

**Tech Stack:** Vue 3, Vite, TypeScript, NestJS, Prisma, PostgreSQL, Redis, BullMQ, nodemailer, Vitest/Jest.

---

## Scope

This plan only initializes the project skeleton. It does not implement authentication, SMTP binding, recipient import, templates, send tasks, or Worker sending behavior.

## File Structure

Create:

```text
backend/
  package.json
  tsconfig.json
  tsconfig.build.json
  nest-cli.json
  .env.example
  src/
    main.ts
    app.module.ts
    health/
      health.controller.ts
      health.controller.spec.ts
  test/
    jest-e2e.json
  prisma/
    schema.prisma

frontend/
  package.json
  tsconfig.json
  tsconfig.node.json
  vite.config.ts
  index.html
  .env.example
  src/
    main.ts
    App.vue
    router/
      index.ts
    services/
      api.ts
    views/
      LoginView.vue
      DashboardView.vue

README.md
```

Modify:

```text
none
```

## Task 1: Backend Package And Config

**Files:**

- Create: `backend/package.json`
- Create: `backend/tsconfig.json`
- Create: `backend/tsconfig.build.json`
- Create: `backend/nest-cli.json`
- Create: `backend/.env.example`

- [ ] **Step 1: Create backend package metadata**

Create `backend/package.json`:

```json
{
  "name": "email-saas-backend",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "build": "nest build",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:prod": "node dist/main",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev"
  },
  "dependencies": {
    "@nestjs/common": "^10.4.15",
    "@nestjs/core": "^10.4.15",
    "@nestjs/platform-express": "^10.4.15",
    "@prisma/client": "^5.22.0",
    "bullmq": "^5.34.2",
    "class-transformer": "^0.5.1",
    "class-validator": "^0.14.1",
    "ioredis": "^5.4.1",
    "nodemailer": "^6.9.16",
    "reflect-metadata": "^0.2.2",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.4.8",
    "@nestjs/schematics": "^10.2.3",
    "@nestjs/testing": "^10.4.15",
    "@types/jest": "^29.5.14",
    "@types/node": "^22.10.2",
    "@types/nodemailer": "^6.4.17",
    "jest": "^29.7.0",
    "prisma": "^5.22.0",
    "source-map-support": "^0.5.21",
    "supertest": "^7.0.0",
    "ts-jest": "^29.2.5",
    "ts-loader": "^9.5.1",
    "ts-node": "^10.9.2",
    "tsconfig-paths": "^4.2.0",
    "typescript": "^5.7.2"
  },
  "jest": {
    "moduleFileExtensions": ["js", "json", "ts"],
    "rootDir": "src",
    "testRegex": ".*\\.spec\\.ts$",
    "transform": {
      "^.+\\.(t|j)s$": "ts-jest"
    },
    "collectCoverageFrom": ["**/*.(t|j)s"],
    "coverageDirectory": "../coverage",
    "testEnvironment": "node"
  }
}
```

- [ ] **Step 2: Create TypeScript and Nest config files**

Create `backend/tsconfig.json`:

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "strict": true,
    "skipLibCheck": true
  }
}
```

Create `backend/tsconfig.build.json`:

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "test", "dist", "**/*spec.ts"]
}
```

Create `backend/nest-cli.json`:

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src"
}
```

- [ ] **Step 3: Create backend environment example**

Create `backend/.env.example`:

```text
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/mail_saas
REDIS_URL=redis://localhost:6379
JWT_SECRET=replace-with-dev-secret
JWT_REFRESH_SECRET=replace-with-dev-refresh-secret
SMTP_SECRET_KEY=replace-with-32-byte-secret
UNSUBSCRIBE_SECRET=replace-with-unsubscribe-secret
APP_BASE_URL=http://localhost:5173
API_BASE_URL=http://localhost:3000
```

## Task 2: Backend Health Check With TDD

**Files:**

- Create: `backend/src/health/health.controller.spec.ts`
- Create: `backend/src/health/health.controller.ts`
- Create: `backend/src/app.module.ts`
- Create: `backend/src/main.ts`
- Create: `backend/test/jest-e2e.json`

- [ ] **Step 1: Write failing health controller test**

Create `backend/src/health/health.controller.spec.ts`:

```ts
import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("returns service status", () => {
    const controller = new HealthController();

    expect(controller.check()).toEqual({
      status: "ok",
      service: "email-saas-api",
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```text
cd backend
npm test -- health.controller.spec.ts
```

Expected:

```text
FAIL because ./health.controller does not exist
```

- [ ] **Step 3: Implement health controller**

Create `backend/src/health/health.controller.ts`:

```ts
import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  @Get()
  check() {
    return {
      status: "ok",
      service: "email-saas-api",
    };
  }
}
```

- [ ] **Step 4: Create app module and bootstrap**

Create `backend/src/app.module.ts`:

```ts
import { Module } from "@nestjs/common";
import { HealthController } from "./health/health.controller";

@Module({
  controllers: [HealthController],
})
export class AppModule {}
```

Create `backend/src/main.ts`:

```ts
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");
  await app.listen(process.env.PORT ? Number(process.env.PORT) : 3000);
}

void bootstrap();
```

Create `backend/test/jest-e2e.json`:

```json
{
  "moduleFileExtensions": ["js", "json", "ts"],
  "rootDir": ".",
  "testEnvironment": "node",
  "testRegex": ".e2e-spec.ts$",
  "transform": {
    "^.+\\.(t|j)s$": "ts-jest"
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run:

```text
cd backend
npm test -- health.controller.spec.ts
```

Expected:

```text
PASS src/health/health.controller.spec.ts
```

## Task 3: Prisma Placeholder Schema

**Files:**

- Create: `backend/prisma/schema.prisma`

- [ ] **Step 1: Create Prisma schema placeholder**

Create `backend/prisma/schema.prisma`:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  name         String?
  status       String   @default("active")
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  @@map("users")
}
```

- [ ] **Step 2: Verify Prisma schema formats**

Run:

```text
cd backend
npx prisma format
```

Expected:

```text
Prisma schema loaded from prisma\schema.prisma
Formatted prisma\schema.prisma
```

## Task 4: Frontend Package And Config

**Files:**

- Create: `frontend/package.json`
- Create: `frontend/tsconfig.json`
- Create: `frontend/tsconfig.node.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/index.html`
- Create: `frontend/.env.example`

- [ ] **Step 1: Create frontend package metadata**

Create `frontend/package.json`:

```json
{
  "name": "email-saas-frontend",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc -b && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@vitejs/plugin-vue": "^5.2.1",
    "vue": "^3.5.13",
    "vue-router": "^4.5.0"
  },
  "devDependencies": {
    "typescript": "^5.7.2",
    "vite": "^6.0.5",
    "vue-tsc": "^2.1.10"
  }
}
```

- [ ] **Step 2: Create frontend TypeScript and Vite config**

Create `frontend/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "skipLibCheck": true,
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "preserve",
    "strict": true
  },
  "include": ["src/**/*.ts", "src/**/*.tsx", "src/**/*.vue"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

Create `frontend/tsconfig.node.json`:

```json
{
  "compilerOptions": {
    "composite": true,
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "skipLibCheck": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

Create `frontend/vite.config.ts`:

```ts
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
  },
});
```

- [ ] **Step 3: Create frontend entry files**

Create `frontend/index.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>外贸营销邮件发送系统</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

Create `frontend/.env.example`:

```text
VITE_API_BASE_URL=http://localhost:3000/api
```

## Task 5: Frontend App Shell

**Files:**

- Create: `frontend/src/main.ts`
- Create: `frontend/src/App.vue`
- Create: `frontend/src/router/index.ts`
- Create: `frontend/src/services/api.ts`
- Create: `frontend/src/views/LoginView.vue`
- Create: `frontend/src/views/DashboardView.vue`

- [ ] **Step 1: Create frontend source files**

Create `frontend/src/main.ts`:

```ts
import { createApp } from "vue";
import App from "./App.vue";
import { router } from "./router";

createApp(App).use(router).mount("#app");
```

Create `frontend/src/router/index.ts`:

```ts
import { createRouter, createWebHistory } from "vue-router";
import DashboardView from "../views/DashboardView.vue";
import LoginView from "../views/LoginView.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/dashboard" },
    { path: "/login", component: LoginView },
    { path: "/dashboard", component: DashboardView },
  ],
});
```

Create `frontend/src/services/api.ts`:

```ts
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000/api";

export async function getHealth() {
  const response = await fetch(`${API_BASE_URL}/health`);

  if (!response.ok) {
    throw new Error("Health check failed");
  }

  return response.json();
}
```

- [ ] **Step 2: Create minimal views**

Create `frontend/src/App.vue`:

```vue
<template>
  <RouterView />
</template>
```

Create `frontend/src/views/LoginView.vue`:

```vue
<template>
  <main class="page">
    <section class="panel">
      <h1>登录</h1>
      <p>外贸营销邮件发送系统</p>
    </section>
  </main>
</template>

<style scoped>
.page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f6f7f9;
  color: #1f2937;
  font-family: Arial, sans-serif;
}

.panel {
  width: min(420px, calc(100vw - 32px));
  border: 1px solid #d9dde3;
  border-radius: 8px;
  background: #ffffff;
  padding: 24px;
}
</style>
```

Create `frontend/src/views/DashboardView.vue`:

```vue
<template>
  <main class="shell">
    <aside class="sidebar">
      <strong>邮件发送系统</strong>
      <nav>
        <a>概览</a>
        <a>发信邮箱</a>
        <a>收件人</a>
        <a>邮件模板</a>
        <a>发送任务</a>
      </nav>
    </aside>
    <section class="content">
      <h1>概览</h1>
      <p>项目骨架已初始化，下一步接入登录与业务模块。</p>
    </section>
  </main>
</template>

<style scoped>
.shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 240px 1fr;
  background: #f6f7f9;
  color: #1f2937;
  font-family: Arial, sans-serif;
}

.sidebar {
  border-right: 1px solid #d9dde3;
  background: #ffffff;
  padding: 20px;
}

.sidebar nav {
  display: grid;
  gap: 10px;
  margin-top: 24px;
}

.sidebar a {
  color: #374151;
}

.content {
  padding: 32px;
}
</style>
```

## Task 6: Root README

**Files:**

- Create: `README.md`

- [ ] **Step 1: Create root README**

Create `README.md`:

```markdown
# 外贸营销邮件批量发送 SaaS

第一版目标是实现稳定、可控、安全的批量邮件发送 MVP。

## 技术栈

- Frontend: Vue 3 + Vite + TypeScript
- Backend: NestJS + TypeScript
- Database: PostgreSQL + Prisma
- Queue: Redis + BullMQ
- Mail: nodemailer

## 本地启动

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

## 文档

开发前请阅读：

- `AGENTS.md`
- `外贸营销邮件批量发送SaaS开发技术文档.md`
- `MVP开发任务拆分.md`
- `技术栈与项目架构决策.md`
- `数据库表结构设计.md`
- `任务状态机与发送调度设计.md`
- `API接口设计.md`
- `本地开发与验收测试指南.md`
```

## Verification

After implementation:

```text
cd backend
npm install
npm test -- health.controller.spec.ts
npm run build
```

```text
cd frontend
npm install
npm run build
```

Expected:

```text
Backend health test passes
Backend build succeeds
Frontend build succeeds
```

## Notes

- If `npm install` needs network access, request approval before running outside the sandbox.
- If there is no Git repository yet, skip commit steps and report that commits were not created.

# Local Services Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add local PostgreSQL and Redis services so the MVP can be tested with durable data and queue infrastructure.

**Architecture:** Use Docker Compose for infrastructure only, keeping the application code and existing Prisma schema unchanged. Add PowerShell helper scripts for bounded startup and short health checks, plus environment documentation for local development.

**Tech Stack:** Docker Compose, PostgreSQL 16, Redis 7, Prisma, PowerShell.

---

### Task 1: Local Infrastructure Definition

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`

- [ ] **Step 1: Add Docker Compose services**

Create `docker-compose.yml` with PostgreSQL and Redis, named volumes, explicit ports, and service health checks.

- [ ] **Step 2: Add local environment example**

Create `.env.example` with `DATABASE_URL`, `REDIS_URL`, `AUTH_REPOSITORY=prisma`, and non-production placeholder secrets.

- [ ] **Step 3: Verify Compose syntax**

Run: `docker compose config`

Expected: Compose prints the normalized configuration without errors.

### Task 2: Developer Scripts

**Files:**
- Create: `scripts/dev-services.ps1`
- Create: `scripts/check-services.ps1`

- [ ] **Step 1: Add bounded service startup script**

Create `scripts/dev-services.ps1` to run `docker compose up -d postgres redis`, then wait up to 60 seconds for both services to become healthy.

- [ ] **Step 2: Add bounded service health check**

Create `scripts/check-services.ps1` to run `docker compose exec -T postgres pg_isready` and `docker compose exec -T redis redis-cli ping` through the existing `scripts/run-with-timeout.ps1`.

- [ ] **Step 3: Verify scripts parse**

Run: `Get-Command -Syntax .\scripts\dev-services.ps1` and `Get-Command -Syntax .\scripts\check-services.ps1`

Expected: PowerShell reports valid command syntax.

### Task 3: Documentation

**Files:**
- Modify: `README.md`
- Modify: `本地开发与验收测试指南.md`

- [ ] **Step 1: Document the local service workflow**

Add commands for copying `.env.example`, starting services, checking services, running migrations, and starting backend/frontend.

- [ ] **Step 2: Note persistent volumes and reset behavior**

Document that data is kept in Docker volumes and can be removed with `docker compose down -v` when a clean local database is needed.

### Task 4: Verification

**Files:**
- No production files.

- [ ] **Step 1: Run syntax checks**

Run: `docker compose config` if Docker is available; otherwise record that Docker verification was skipped because Docker is unavailable.

- [ ] **Step 2: Run project checks**

Run the shortest relevant checks that do not require a long-running service: PowerShell script syntax and, if feasible, `npm run build` for backend.

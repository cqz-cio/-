# Auth Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a minimal backend authentication foundation with register, login, current-user lookup, password hashing, and bearer token verification.

**Architecture:** Implement a focused NestJS `AuthModule` with small services: password hashing, token signing/verification, an in-memory user repository for the bootstrap phase, auth business logic, controller endpoints, and a guard for protected routes. Persistence will be swapped to Prisma in the database stage.

**Tech Stack:** NestJS, TypeScript, Node `crypto`, Jest.

---

## Scope

This stage implements backend auth only. It does not add frontend login forms, PostgreSQL persistence, refresh-token storage, password reset, or rate limiting. The repository is intentionally in-memory for this bootstrap stage and must not be treated as production-ready persistence.

## Tasks

- Create auth DTOs, types, and repository interface.
- Write failing tests for password hashing, token signing, and auth service behavior.
- Implement minimal services to pass those tests.
- Add controller endpoints for `/api/auth/register`, `/api/auth/login`, and `/api/me`.
- Add bearer-token guard.
- Register `AuthModule` in `AppModule`.
- Run targeted auth tests, health test, and backend build.

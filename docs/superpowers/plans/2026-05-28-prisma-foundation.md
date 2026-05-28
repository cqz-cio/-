# Prisma Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the first persistent data foundation: full MVP Prisma schema and a Prisma-backed user repository that can replace the in-memory auth repository when PostgreSQL is available.

**Architecture:** Keep auth tests stable with the existing in-memory repository, add `PrismaModule` and `PrismaService`, and implement `PrismaUserRepository` behind the same `UserRepository` interface. `AuthModule` uses an environment flag to choose memory or Prisma until local PostgreSQL is configured.

**Tech Stack:** NestJS, TypeScript, Prisma, PostgreSQL, Jest.

---

## Scope

This stage does not run database migrations unless PostgreSQL is available. It must pass schema formatting, Prisma client generation, existing auth tests, and backend build.

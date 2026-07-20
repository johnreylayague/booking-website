---
name: mcp-prisma
description: Use for Prisma ORM operations — migrations, schema management, database resets, and Prisma Studio. Trigger when user uses /mcp-prisma command.
---

# Prisma MCP

## Available Tools

| Operation | Tool |
|-----------|------|
| Run migrations | `mcp__prisma__migrate-dev` |
| Reset database | `mcp__prisma__migrate-reset` |
| Check migration status | `mcp__prisma__migrate-status` |
| Open Prisma Studio | `mcp__prisma__Prisma-Studio` |

## Usage

The content after `/prisma` is passed as the operation. Common uses:

- `/prisma migrate-dev` — apply pending migrations
- `/prisma migrate-reset` — reset database and re-apply migrations (dev only)
- `/prisma migrate-status` — check migration state
- `/prisma studio` — open Prisma Studio GUI

## Project Context

- Schema: `prisma/schema.prisma`
- Config: `prisma.config.ts`
- Generated client: `generated/prisma/`
- Migrations: `prisma/migrations/`
- Project CWD for all tools: `D:\Github\booking-website\.claude\worktrees\worktree-court-booking-impl`

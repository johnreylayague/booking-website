# Prisma Seed `server-only` Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow the standalone Prisma seed script to start under `tsx` without the `server-only` package throwing before seed execution.

**Architecture:** Keep `prisma/seed.ts` as the existing standalone CLI entrypoint and remove the Next.js Server Component marker that is incompatible with normal Node.js export conditions. Do not alter Prisma configuration, RBAC behavior, database logic, dependencies, migrations, or generated files.

**Tech Stack:** TypeScript, Node.js/tsx, Prisma 7, ESLint

## Global Constraints

- Modify only the implementation line `import 'server-only';` in `prisma/seed.ts`.
- Preserve every other line in `prisma/seed.ts`.
- Do not modify `prisma.config.ts`, `package.json`, `prisma/schema.prisma`, generated Prisma files, or migrations.
- Preserve the existing untracked `prisma/migrations/20260730043644_add_rbac_models/` directory exactly as-is.
- Do not execute `npx prisma db seed` or any other command that writes to the database; the user will run the seed manually.
- Do not stage or commit any file without explicit user approval after showing the diff and proposed commit message.

## File Structure

- Modify: `prisma/seed.ts:1` — remove the incompatible `server-only` marker from the standalone seed entrypoint.
- Reference: `prisma.config.ts:9` — continues to run `npx tsx prisma/seed.ts`; no change.
- Reference: `docs/superpowers/specs/2026-07-30-prisma-seed-server-only-fix-design.md` — approved design; no implementation change.
- Test files: none. A deterministic static regression command checks the entrypoint without connecting to the database.

---

### Task 1: Remove the incompatible seed marker and verify safely

**Files:**
- Modify: `prisma/seed.ts:1`
- Test: no test file; run the static Node.js assertion below

**Interfaces:**
- Consumes: Prisma's existing seed command `npx tsx prisma/seed.ts` from `prisma.config.ts:9`.
- Produces: A standalone seed entrypoint whose first import is `import 'dotenv/config';` and which retains all existing Prisma/RBAC behavior.

- [ ] **Step 1: Capture the pre-change worktree state**

Run:

```bash
git status --short
```

Expected: the existing untracked `prisma/migrations/20260730043644_add_rbac_models/` directory is visible. Record any other pre-existing changes and do not modify them.

- [ ] **Step 2: Run the non-database regression check and verify it fails**

Run:

```bash
node -e "const fs=require('node:fs');const source=fs.readFileSync('prisma/seed.ts','utf8');if(/^import ['\"]server-only['\"];?\r?$/m.test(source)){console.error('FAIL: seed entrypoint imports server-only');process.exit(1)}console.log('PASS: seed entrypoint does not import server-only')"
```

Expected: exit code `1` with `FAIL: seed entrypoint imports server-only`. This reproduces the invalid entrypoint boundary without loading the seed or touching the database.

- [ ] **Step 3: Apply the minimal implementation**

Delete only this line from the top of `prisma/seed.ts`:

```ts
import 'server-only';
```

The file must now begin exactly with:

```ts
import 'dotenv/config';
import { PrismaClient } from '../prisma/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../lib/auth/permissions-seed';
```

Do not reorder or edit any other line.

- [ ] **Step 4: Re-run the non-database regression check and verify it passes**

Run:

```bash
node -e "const fs=require('node:fs');const source=fs.readFileSync('prisma/seed.ts','utf8');if(/^import ['\"]server-only['\"];?\r?$/m.test(source)){console.error('FAIL: seed entrypoint imports server-only');process.exit(1)}console.log('PASS: seed entrypoint does not import server-only')"
```

Expected: exit code `0` with `PASS: seed entrypoint does not import server-only`.

- [ ] **Step 5: Run the focused lint check**

Run:

```bash
npx eslint prisma/seed.ts
```

Expected: exit code `0` with no ESLint errors. This command performs no database operation.

- [ ] **Step 6: Verify the implementation diff and preserve unrelated work**

Run:

```bash
git diff -- prisma/seed.ts
git status --short
```

Expected: the `prisma/seed.ts` diff contains exactly one deleted line, `import 'server-only';`. The existing migration directory remains untracked and unchanged; the approved spec and this plan may also appear as untracked documentation files.

- [ ] **Step 7: Hand off database verification to the user**

Report that non-database checks passed and ask the user to run:

```bash
npx prisma db seed
```

Expected manual result: the command no longer throws from `node_modules/server-only/index.js` at `prisma/seed.ts:1`; it proceeds to environment validation and the existing RBAC transaction. Do not run this command on the user's behalf.

- [ ] **Step 8: Stop before version-control actions**

Show the focused diff and propose this commit message without staging or committing:

```text
fix: remove server-only marker from Prisma seed
```

Wait for explicit user approval before any `git add` or `git commit` command.

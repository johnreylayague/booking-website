# Make idempotencyKey Required on Booking Model

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Change `idempotencyKey` from optional (`String?`) to required (`String`) on the Booking model since the database has been reset and no legacy rows exist.

**Tech Stack:** Prisma, MySQL

---

## Task 1: Update Schema — Make idempotencyKey Required

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Change `idempotencyKey` to required**

Find in the `Booking` model:
```prisma
idempotencyKey  String?        @unique
```

Change to:
```prisma
idempotencyKey  String         @unique
```

- [ ] **Step 2: Generate migration**

```bash
npx prisma migrate dev --name make_idempotency_key_required
```

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "fix(schema): make idempotencyKey required on Booking

Database reset means no legacy rows — idempotencyKey can now be
a mandatory field.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

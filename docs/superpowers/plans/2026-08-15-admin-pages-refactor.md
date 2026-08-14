# Admin Pages Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor 6 non-compliant admin pages to follow `data/` → `services/` → `actions/` layering. Pages become thin async server components.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma, `lib/errors.ts` typed errors.

**Spec:** `docs/notes/code-format.md` §5–8, §13. Reference: `services/landing-service.ts`, `services/booking-service.ts`.

**B pages from audit:**
1. `app/(protected)/admin/courts/page.tsx` — B
2. `app/(protected)/admin/operating-hours/page.tsx` — B
3. `app/(protected)/admin/pages/page.tsx` — B
4. `app/(protected)/admin/rbac/page.tsx` — B
5. `app/(protected)/admin/sport-types/page.tsx` — B
6. `app/(protected)/admin/venues/page.tsx` — B

---

### Task 1: Refactor `admin/courts/page.tsx`

- [ ] Read `app/(protected)/admin/courts/page.tsx` — identify Prisma calls and inline transforms
- [ ] Create `data/admin-court-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/admin-court-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i courts`
- [ ] `npx eslint "app/(protected)/admin/courts/page.tsx"`
- [ ] Commit

### Task 2: Refactor `admin/operating-hours/page.tsx`

- [ ] Read `app/(protected)/admin/operating-hours/page.tsx` — identify Prisma calls and inline transforms
- [ ] Create `data/admin-operating-hours-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/admin-operating-hours-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i "operating-hours"`
- [ ] `npx eslint "app/(protected)/admin/operating-hours/page.tsx"`
- [ ] Commit

### Task 3: Refactor `admin/pages/page.tsx`

- [ ] Read `app/(protected)/admin/pages/page.tsx` — identify Prisma calls and inline transforms
- [ ] Create `data/admin-page-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/admin-page-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i "admin.*page"`
- [ ] `npx eslint "app/(protected)/admin/pages/page.tsx"`
- [ ] Commit

### Task 4: Refactor `admin/rbac/page.tsx`

- [ ] Read `app/(protected)/admin/rbac/page.tsx` — identify Prisma calls and inline transforms
- [ ] Create `data/admin-rbac-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/admin-rbac-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i rbac`
- [ ] `npx eslint "app/(protected)/admin/rbac/page.tsx"`
- [ ] Commit

### Task 5: Refactor `admin/sport-types/page.tsx`

- [ ] Read `app/(protected)/admin/sport-types/page.tsx` — identify Prisma calls and inline transforms
- [ ] Create `data/admin-sport-type-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/admin-sport-type-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i "sport"`
- [ ] `npx eslint "app/(protected)/admin/sport-types/page.tsx"`
- [ ] Commit

### Task 6: Refactor `admin/venues/page.tsx`

- [ ] Read `app/(protected)/admin/venues/page.tsx` — identify Prisma calls and inline transforms
- [ ] Create `data/admin-venue-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/admin-venue-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i venue`
- [ ] `npx eslint "app/(protected)/admin/venues/page.tsx"`
- [ ] Commit

---

## Verification (end of all refactors)

```bash
npx tsc --noEmit --project tsconfig.json
npx eslint .
```

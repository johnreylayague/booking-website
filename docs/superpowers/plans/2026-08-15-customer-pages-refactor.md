# Customer Pages Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor 3 non-compliant customer pages to follow `data/` → `services/` → `actions/` layering. Pages become thin async server components.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma, `lib/errors.ts` typed errors.

**Spec:** `docs/notes/code-format.md` §5–8, §13. Reference: `services/landing-service.ts`, `services/booking-service.ts`.

**B pages from audit:**
1. `app/(protected)/customer/bookings/page.tsx` — B (inline filter/sort for upcoming/past/cancelled)
2. `app/(protected)/customer/page.tsx` — B (heavy dashboard logic ~50 lines)
3. `app/(protected)/customer/profile/page.tsx` — B (calls `@/lib/queries/profile` instead of a service)

---

### Task 1: Refactor `customer/bookings/page.tsx`

- [ ] Read `app/(protected)/customer/bookings/page.tsx` — identify inline filter/sort transforms
- [ ] Create `data/customer-booking-dto.ts` — Prisma queries → typed DTOs (or extend existing DTOs)
- [ ] Create `services/customer-booking-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i "customer"`
- [ ] `npx eslint "app/(protected)/customer/bookings/page.tsx"`
- [ ] Commit

### Task 2: Refactor `customer/page.tsx`

- [ ] Read `app/(protected)/customer/page.tsx` — identify ~50 lines of dashboard business logic
- [ ] Create `data/customer-dashboard-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/customer-dashboard-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i "customer"`
- [ ] `npx eslint "app/(protected)/customer/page.tsx"`
- [ ] Commit

### Task 3: Refactor `customer/profile/page.tsx`

- [ ] Read `app/(protected)/customer/profile/page.tsx` — confirm calls `@/lib/queries/profile` instead of service
- [ ] Create `services/customer-profile-service.ts` — calls existing DTO, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i profile`
- [ ] `npx eslint "app/(protected)/customer/profile/page.tsx"`
- [ ] Commit

---

## Verification (end of all refactors)

```bash
npx tsc --noEmit --project tsconfig.json
npx eslint .
```

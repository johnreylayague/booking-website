# Cashier Pages Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor 1 non-compliant cashier page (`pos/page.tsx`) to follow `data/` → `services/` → `actions/` layering.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma, `lib/errors.ts` typed errors.

**Spec:** `docs/notes/code-format.md` §5–8, §13. Reference: `services/landing-service.ts`, `services/booking-service.ts`.

**B pages from audit:** 1 (pos)

**Issue:** `pos/page.tsx` calls `withErrorHandling(getCashierTodaySnapshot)` from `@/data/cashier-booking-dto.ts` directly — skips the service layer and uses `withErrorHandling`. Fix: create `services/cashier-pos-service.ts` + `actions/pos-actions.ts`, slim page.

---

### Task 1: Refactor `cashier/pos/page.tsx`

- [ ] Read `app/(protected)/cashier/pos/page.tsx` — confirm `withErrorHandling` + DTO import pattern
- [ ] Read `data/cashier-booking-dto.ts` — note `CashierTodaySnapshot` type
- [ ] Create `services/cashier-pos-service.ts` — `getPosTodaySnapshot()` calls DTO, runs `requirePermission(PERMISSIONS.CASHIER_ACCESS)`, throws `QueryError`
- [ ] Create `actions/pos-actions.ts` — `'use server'` wrapper calling `getPosTodaySnapshot()`
- [ ] Modify `pos/page.tsx` — slim to thin consumer, call action, remove `withErrorHandling` + DTO import
- [ ] `npx tsc --noEmit 2>&1 | grep -i pos`
- [ ] `npx eslint "app/(protected)/cashier/pos/page.tsx"`
- [ ] Commit

---

## Verification (end of all refactors)

```bash
npx tsc --noEmit --project tsconfig.json
npx eslint .
```

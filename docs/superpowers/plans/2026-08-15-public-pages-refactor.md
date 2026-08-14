# Public Pages Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor 1 non-compliant public page (`courts/[id]/page.tsx`) to follow `data/` → `services/` → `actions/` layering.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma, `lib/errors.ts` typed errors.

**Spec:** `docs/notes/code-format.md` §5–8, §13. Reference: `services/landing-service.ts`, `services/booking-service.ts`.

**B pages from audit:** 1 (courts/[id])

**Issue:** `courts/[id]/page.tsx` has inline `normalizeStringArray` transforms and calls DTOs directly.

---

### Task 1: Refactor `courts/[id]/page.tsx`

- [ ] Read `app/(public)/courts/[id]/page.tsx` — identify inline transforms and DTO calls
- [ ] Create `data/court-detail-dto.ts` — Prisma queries → typed DTOs
- [ ] Create `services/court-detail-service.ts` — orchestrates DTOs, throws `QueryError`
- [ ] Slim page to thin consumer
- [ ] `npx tsc --noEmit 2>&1 | grep -i "court"`
- [ ] `npx eslint "app/(public)/courts/[id]/page.tsx"`
- [ ] Commit

---

## Verification (end of all refactors)

```bash
npx tsc --noEmit --project tsconfig.json
npx eslint .
```

# Pages Code-Format Refactor Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Audit all 24 page files in `app/` against the established `data/` → `services/` → `actions/` layering (per `docs/notes/code-format.md` §5–8, §13) and refactor non-compliant pages to follow the same pattern used by `services/booking-service.ts` and the just-refactored `services/landing-service.ts`.

**Architecture:**
- **Audit pass** classifies each page as: (A) compliant, (B) needs refactor, (C) pure-UI (no data work needed).
- **Refactor pass** for (B) pages extracts Prisma calls + presentation logic into `data/<page>-dto.ts` + `services/<page>-service.ts`, leaving pages as thin async server components.
- **Verification** runs `tsc --noEmit` + `npx eslint` project-wide.

**Tech Stack:** Next.js 16 App Router, TypeScript, Prisma, existing `lib/errors.ts` typed errors, existing `lib/prisma.ts` singleton.

**Spec:** `docs/notes/code-format.md` §5 (Backend Layers), §6 (DTO Type Location), §7 (DTO Helpers), §8 (DTO Functions), §13 (Service Errors). Reference implementation: `services/booking-service.ts` and the freshly-shipped `services/landing-service.ts`.

## Global Constraints

- Pages must remain async server components unless they require client interactivity (in which case extract a `_components/` client child and keep the page as a thin server shell).
- DTO files live in `data/<feature>-dto.ts`, return typed interfaces from `data/dto-types.ts` (no inline interfaces in DTO files unless feature-specific).
- Services live in `services/<feature>-service.ts`, call DTOs directly (no `withErrorHandling`), throw typed errors from `@/lib/errors`.
- Auth-protected pages must call `requirePermission(...)` from `services/permission-service.ts` before any DTO call.
- Mutations still go through `actions/<feature>-actions.ts` with `'use server'` directive.
- Constants (e.g. icon registries, stat configs) live in `constants/`.
- Don't refactor pages that are already compliant (e.g., most `admin/*` pages already call `services/booking-service.ts`).

---

## Pre-flight: audit all pages

Run the audit once. Output drives the per-page refactor tasks below.

### Task 1: Audit all 24 page files for layering compliance

**Files:**
- Read: all 24 pages listed below (no file modifications)
- Output: a written classification

**Files to audit:**

```
app/(protected)/admin/[...slug]/page.tsx
app/(protected)/admin/availability/page.tsx
app/(protected)/admin/bookings/page.tsx
app/(protected)/admin/courts/page.tsx
app/(protected)/admin/operating-hours/page.tsx
app/(protected)/admin/page.tsx
app/(protected)/admin/pages/page.tsx
app/(protected)/admin/rbac/page.tsx
app/(protected)/admin/sport-types/page.tsx
app/(protected)/admin/venues/page.tsx
app/(protected)/cashier/bookings/page.tsx
app/(protected)/cashier/dashboard/page.tsx
app/(protected)/cashier/pos/page.tsx
app/(protected)/cashier/revenue/page.tsx
app/(protected)/customer/bookings/page.tsx
app/(protected)/customer/page.tsx
app/(protected)/customer/profile/page.tsx
app/(public)/auth/admin/login/page.tsx
app/(public)/auth/cashier/login/page.tsx
app/(public)/auth/customer/page.tsx
app/(public)/auth/staff/login/page.tsx
app/(public)/courts/[id]/page.tsx
app/forbidden/page.tsx
app/(public)/page.tsx (already refactored — should be marked compliant)
```

For each file, classify into:

- **A — Compliant**: page calls `services/<feature>-service.ts` only; no Prisma imports; no `withErrorHandling`; no inline JSX business logic.
- **B — Needs refactor**: page contains Prisma calls, DTO mapping, or presentation logic that should move to `data/` + `services/`.
- **C — Pure UI**: page is a login form / static page / pure client-component shell with no server-side data work.

- [ ] **Step 1: Run a parallel Explore agent for each route group**

Spawn one Explore agent per route group (admin, cashier, customer, public). Each agent's prompt:

```text
Audit every `page.tsx` in `app/(protected)/<group>/` (list the actual paths).

For each page:
1. Read the full file.
2. Check for:
   - `import { prisma } from '@/lib/prisma'` or `import 'server-only'` in the file (signals non-compliant)
   - Calls to DTO files in `data/` directly from the page (acceptable IF the page is purely passing through; flag if mixed with logic)
   - Calls to `services/` files (compliant)
   - Calls to `withErrorHandling` (non-compliant)
   - Inline `.map()` data transformations on DTOs (non-compliant — should be in services)
3. Classify as A (compliant), B (needs refactor), or C (pure UI).
4. For each B page, list:
   - What data it currently fetches (Prisma calls)
   - What presentation logic could move to services
   - Whether auth check is present

Report results as a markdown table:

| Page | Classification | Issues | Required DTO | Required Service |
|---|---|---|---|---|
```

Expected: 4 tables, one per route group, summing 24 rows.

- [ ] **Step 2: Aggregate classifications into a single remediation list**

Combine the 4 tables into one. Output the list to the user with the count of each classification:
- `A: N pages (no work)`
- `B: N pages (refactor needed)`
- `C: N pages (no work)`

- [ ] **Step 3: Decide whether to split into subsystem plans**

If B > 10 pages, **stop and split this plan** into:
- `2026-08-15-admin-pages-refactor.md`
- `2026-08-15-cashier-pages-refactor.md`
- `2026-08-15-customer-pages-refactor.md`
- `2026-08-15-public-pages-refactor.md`

If B ≤ 10 pages, continue with one consolidated plan below.

- [ ] **Step 4: Commit the audit report**

Write the audit report to `docs/notes/2026-08-15-pages-audit.md` and commit:

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git add docs/notes/2026-08-15-pages-audit.md
git commit -m "docs: audit all 24 pages for data/services/actions layering compliance"
```

---

## Refactor pattern (applied to every B-classified page)

Each B page gets the same recipe as `services/landing-service.ts`:

### Task N: Refactor `<page>.tsx` to consume `<page>-service.ts`

**Files:**
- Create: `data/<page>-dto.ts` (Prisma → typed DTO)
- Create: `services/<page>-service.ts` (orchestrates DTOs, throws typed `QueryError`)
- Modify: `app/<path>/page.tsx` (replace body with `get<Page>Data()` call + JSX)
- Test: none (verified at runtime via the page)

**Recipe:**

1. Read the page. Identify every Prisma call and every `.map()` DTO transform.
2. Create `data/<page>-dto.ts` with one exported `get<Feature>DTO()` function per data source. Body is `await prisma.X.findMany(...)` + inline `.map((row) => ({ ...rowToDto(row) }))`. Returns a typed interface — declare inline if feature-specific, otherwise add to `data/dto-types.ts`.
3. Create `services/<page>-service.ts` with `get<Page>Data()`:
   ```ts
   import 'server-only';
   import { QueryError } from '@/lib/errors';
   import { get<X>DTO } from '@/data/<page>-dto';
   // + any required auth/permission imports

   export async function get<Page>Data() {
     let data;
     try {
       data = await get<X>DTO();
     } catch (error) {
       throw new QueryError(
         `get<Page>Data failed: ${error instanceof Error ? error.message : String(error)}`
       );
     }
     return data;
   }
   ```
4. Modify the page: replace the entire data-fetching section with one line:
   ```ts
   const data = await get<Page>Data();
   ```
   Keep the JSX. Adjust variable names if needed so the JSX references still bind.

- [ ] **Step N.1: Verify file compiles**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx tsc --noEmit --project tsconfig.json 2>&1 | grep -i "<page-name>"
```

Expected: no errors.

- [ ] **Step N.2: Verify lint passes**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx eslint "app/<path>/page.tsx"
```

Expected: clean (or only pre-existing project warnings).

- [ ] **Step N.3: Smoke-test the page**

Hit the dev server URL and confirm the page renders without console errors.

- [ ] **Step N.4: Commit**

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
git add data/<page>-dto.ts services/<page>-service.ts "app/<path>/page.tsx"
git commit -m "refactor(<page>): extract data/service layers, page is thin consumer"
```

---

## Verification (end of all refactors)

```bash
cd "D:/Github/booking-website/.claude/worktrees/refactor-customer"
npx tsc --noEmit --project tsconfig.json
npx eslint .
```

Both expected to be clean. Spot-check 3 pages in the browser to confirm no rendering regression.

---

## Self-Review

**Spec coverage:**
- Audit all 24 pages → Task 1
- Refactor non-compliant pages → Task N (one per B page)
- Verify project-wide → Verification section

**Placeholder scan:** The Task N body is the recipe — applied per-page. Each refactor instance must copy the recipe, not reference "as above".

**Type consistency:** `<X>DTO` and `get<Page>Data` follow the same naming convention used by the reference implementations (`services/booking-service.ts`, `services/landing-service.ts`).

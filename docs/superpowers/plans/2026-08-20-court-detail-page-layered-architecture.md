# Court Detail Page — Layered Architecture Compliance

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `app\(public)\courts\[id]\page.tsx` and its service to follow the strict one-way layer chain: `page.tsx → services/ → data/`. The service returns `ServiceResult<T>` and the page unwraps it with inline type guards.

**Architecture:** Two files change. `court-detail-service.ts` returns `ServiceResult<CourtDetailPageData>` instead of throwing `QueryError`; the page uses inline type guards to handle `SUCCESS` vs `NOT_FOUND`/`UNEXPECTED`.

**Tech Stack:** Next.js App Router (RSC), TypeScript, `ServiceResult<T>` from `@/lib/utils/action-result`.

**Spec:** `docs/notes/layered-architecture.md`

---

## Global Constraints

- Service functions return `ServiceResult<T>` — never throw on expected error paths.
- Page unwraps `ServiceResult<T>` inline with typed `if (result.type === ActionResult.X)` guards.
- All Prisma/DB queries stay in `data/` or `lib/queries/` — service calls them, never queries directly.
- Inline filtering, arithmetic, and transformation stay in the service.

---

## File Structure

```
services/court-detail-service.ts   ← Modify: change return type to ServiceResult<CourtDetailPageData>
app/(public)/courts/[id]/page.tsx ← Modify: inline unwrap with type guards, replace notFound() with typed guard
```

---

## Task Right-Sizing

Single task: refactor both files together. The service change and page change are tightly coupled — the page can't be updated until the service returns `ServiceResult<T>`.

---

## Task 1: Refactor `court-detail-service.ts` to return `ServiceResult<CourtDetailPageData>`

**Files:**
- Modify: `services/court-detail-service.ts`

**Interfaces:**
- Consumes: `getCourtById`, `getSessionUserDTO`, `findUserPastBookingsForCourt`, `getReviewsDTO` (all unchanged from data/)
- Produces: `CourtDetailPageData` (alias unchanged), `GetCourtDetailPageResult = ServiceResult<CourtDetailPageData>`

- [ ] **Step 1: Add `ActionResult` import and typed alias**

```ts
import { ActionResult } from '@/lib/utils/action-result';
import type { ServiceResult } from '@/lib/utils/action-result';

export type GetCourtDetailPageResult = ServiceResult<CourtDetailPageData>;
```

- [ ] **Step 2: Remove `QueryError` usage**

Remove:
```ts
import { QueryError } from '@/lib/errors';
```

- [ ] **Step 3: Replace throw with `ServiceResult` return**

Change the function signature and body to return `Promise<GetCourtDetailPageResult>`:

```ts
export async function getCourtDetailPageData(
  uuid: string
): Promise<GetCourtDetailPageResult> {
  try {
    const court = await getCourtById(uuid) as CourtWithDbId;
    if (!court) {
      return {
        type: ActionResult.NO_MATCHING_PAGE,
        data: null as unknown as CourtDetailPageData,
        message: `Court not found: ${uuid}`,
      };
    }

    // ... rest of logic, same as before until the return
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}
```

- [ ] **Step 4: Replace the final `return { court, isEligible, reviews }` with `ServiceResult.SUCCESS`**

```ts
    return {
      type: ActionResult.SUCCESS,
      data: { court, isEligible, reviews },
      message: 'Court loaded.',
    };
```

- [ ] **Step 5: Commit**

```bash
git add services/court-detail-service.ts
git commit -m "refactor(court-detail): return ServiceResult instead of throwing QueryError"
```

---

## Task 2: Refactor `page.tsx` to unwrap `ServiceResult` inline with type guards

**Files:**
- Modify: `app/(public)/courts/[id]/page.tsx:1-36` (imports and data fetching only — rest of JSX unchanged)
- Modify: `app/(public)/courts/[id]/page.tsx:162-164` (review section guard — uses `result.data.isEligible`)

**Interfaces:**
- Consumes: `getCourtDetailPageData` → `GetCourtDetailPageResult`
- Produces: JSX render with typed `court`, `isEligible`, `reviews` locals

- [ ] **Step 1: Add `ActionResult` import**

```ts
import { ActionResult } from '@/lib/utils/action-result';
```

- [ ] **Step 2: Replace `notFound()` call with inline type guard**

Change lines 31-35:

```ts
// Before:
const { court, isEligible, reviews } = await getCourtDetailPageData(id);

if (!court) {
  notFound();
}

// After:
const result = await getCourtDetailPageData(id);

if (result.type === ActionResult.NO_MATCHING_PAGE) {
  notFound();
}
if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}

const { court, isEligible, reviews } = result.data;
```

- [ ] **Step 3: Verify the rest of the page (lines 37-183) is unchanged**

The JSX from line 37 onward should not change. The `court` variable is now typed via destructuring from `result.data`.

- [ ] **Step 4: Commit**

```bash
git add "app/(public)/courts/[id]/page.tsx"
git commit -m "refactor(courts): inline ServiceResult unwrap in page, follow layered architecture"
```

---

## Self-Review Checklist

- [ ] Spec coverage: `page.tsx → services/ → data/` one-way chain enforced? Yes — page calls service, service calls data.
- [ ] `ServiceResult<T>` returned from service? Yes — `GetCourtDetailPageResult` alias added.
- [ ] `QueryError` throw removed from service? Yes — replaced with `NO_MATCHING_PAGE` / `UNEXPECTED` returns.
- [ ] Page uses inline type guards, not helper unwrap? Yes — `if (result.type === ActionResult.NO_MATCHING_PAGE)` etc.
- [ ] `notFound()` still used for `NO_MATCHING_PAGE`? Yes — this is correct Next.js behavior for a missing resource.
- [ ] `UNEXPECTED` re-thrown as `Error` so error boundary handles it? Yes.
- [ ] All Prisma queries remain in `data/` layer? Yes — `getCourtById`, `getReviewsDTO`, `findUserPastBookingsForCourt` are all data-layer functions.
- [ ] Inline arithmetic/filtering still in service? Yes — `pastBookings.length > 0` and `rawReviews.map(...)` are unchanged.
- [ ] No placeholder/TBD in steps? Verified.
- [ ] Type consistency: `result.data` yields `CourtDetailPageData` which contains `{ court, isEligible, reviews }` — same shape as before.

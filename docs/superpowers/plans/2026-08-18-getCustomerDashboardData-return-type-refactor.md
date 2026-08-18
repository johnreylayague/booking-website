# getCustomerDashboardData — Proper Return Type Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Update `getCustomerDashboardData` to return a proper discriminated union where every case has `type`, `data`, and `message`. This enables TypeScript to narrow correctly with no `as unknown as` casts needed.

**Architecture:** Return type is a discriminated union tagged by `type`. All branches carry `type`, `data`, and `message` — consistent shape across success and error cases. The page narrows on `type !== 'success'` and accesses `result.data` directly.

**Tech Stack:** Next.js, TypeScript

**Spec:** N/A (refactor only)

---

## Global Constraints

- All files use TypeScript strict mode.
- Imports follow the `@/` path alias convention.
- Page component is a thin async server component — no business logic.

---

## Return Type

**All 3 cases share the same shape: `type`, `data`, `message`.**

```typescript
// New return type
type GetCustomerDashboardResult =
  | { type: 'success';  data: NextBookingData; message: 'Dashboard loaded.' }
  | { type: 'unauthorized'; data: null; message: string }
  | { type: 'unexpected';  data: null; message: string };
```

| Case | `type` | `data` | `message` |
|------|--------|--------|-----------|
| Success | `'success'` | `NextBookingData` | `'Dashboard loaded.'` |
| Unauthorized | `'unauthorized'` | `null` | user-friendly string |
| Unexpected | `'unexpected'` | `null` | error detail |

---

## File Structure

| File | Change |
|------|--------|
| `services/customer-dashboard-service.ts` | Update return type + all return statements |
| `app/(protected)/customer/page.tsx` | Update destructuring to use `result.data` |

---

## Task 1: Update services/customer-dashboard-service.ts

**Files:**
- Modify: `services/customer-dashboard-service.ts`

**Interfaces:**
- Consumes: `getSessionUserDTO`, `findCustomerBookings` — unchanged
- Produces: `getCustomerDashboardData` with new return type `GetCustomerDashboardResult`

---

### Code Diffs

#### Return type declaration (add above function)

```typescript
export type GetCustomerDashboardResult =
  | { type: 'success';  data: NextBookingData; message: 'Dashboard loaded.' }
  | { type: 'unauthorized'; data: null; message: string }
  | { type: 'unexpected';  data: null; message: string };
```

#### Function signature

```diff
- export async function getCustomerDashboardData(): Promise<NextBookingData | { type: string; message: string }>
+ export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult>
```

#### Return statement — success case

```diff
- return { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null };
+ return {
+   type: 'success',
+   data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null },
+   message: 'Dashboard loaded.',
+ };
```

#### Return statement — unauthorized case

```diff
- return { type: ActionResult.UNAUTHORIZED, message: 'Please log in to view your dashboard.' };
+ return { type: 'unauthorized', data: null, message: 'Please log in to view your dashboard.' };
```

#### Return statement — unexpected case (add try/catch)

Wrap the body in try/catch:
```typescript
export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult> {
  try {
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return { type: 'unauthorized', data: null, message: 'Please log in to view your dashboard.' };
    }
    const bookingsResult = await findCustomerBookings(userResult.id);
    const user: SessionUserDTO | null = userResult;
    const allBookings: CustomerBookingDTO[] = bookingsResult as unknown as CustomerBookingDTO[];

    // Next booking + pending reviews logic (unchanged) ...

    return {
      type: 'success',
      data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null },
      message: 'Dashboard loaded.',
    };
  } catch (error) {
    return {
      type: 'unexpected',
      data: null,
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}
```

#### Remove unused imports

```diff
- import { ActionResult } from '@/lib/utils/action-result';
```
(`ActionResult` is no longer needed in this file)

---

**Full updated file:**

```typescript
// services/customer-dashboard-service.ts
import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { findCustomerBookings } from '@/data/booking-dto';
import type { CustomerBookingDTO } from '@/data/dto-types';

export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: { courtDbId: number; courtName: string } | null;
  firstName: string;
  userFullName: string | null;
}

export type GetCustomerDashboardResult =
  | { type: 'success';  data: NextBookingData; message: 'Dashboard loaded.' }
  | { type: 'unauthorized'; data: null; message: string }
  | { type: 'unexpected';  data: null; message: string };

/**
 * Customer dashboard — composes next booking, pending review count, and
 * first-pending-court for the review CTA.
 *
 * All dashboard computation lives here so the page is a thin async server
 * component that only renders JSX.
 */
export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult> {
  try {
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return { type: 'unauthorized', data: null, message: 'Please log in to view your dashboard.' };
    }

    const bookingsResult = await findCustomerBookings(userResult.id);
    const user: SessionUserDTO | null = userResult;
    const allBookings: CustomerBookingDTO[] = bookingsResult as unknown as CustomerBookingDTO[];

    // Next booking — soonest CONFIRMED booking (date ASC, startTime ASC tiebreak).
    const nextBooking = [...allBookings]
      .filter((b) => b.status === BookingStatus.CONFIRMED)
      .sort((a, b) => {
        if (a.date === b.date) return a.startTime.localeCompare(b.startTime);
        return a.date.localeCompare(b.date);
      })[0] ?? null;

    // Pending reviews — distinct courts with a completed booking that ended
    // before now. With multi-reviews allowed, every such court counts.
    const now = new Date();

    const pendingReviewCourts = new Map<number, { courtDbId: number; courtName: string }>();
    for (const b of allBookings) {
      if (b.status !== BookingStatus.COMPLETED) continue;
      const endAt = new Date(b.date + 'T' + b.endTime);
      if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
      if (!pendingReviewCourts.has(b.courtDbId)) {
        pendingReviewCourts.set(b.courtDbId, { courtDbId: b.courtDbId, courtName: b.courtName });
      }
    }
    const pendingReviewCount = pendingReviewCourts.size;

    const pendingReviewsList = allBookings.filter(
      (b) => b.status === BookingStatus.COMPLETED && pendingReviewCourts.has(b.courtDbId)
    );
    const firstPendingReview = [...pendingReviewsList].sort((a, b) => a.date.localeCompare(b.date))[0];
    const firstCourt = firstPendingReview ? { courtDbId: firstPendingReview.courtDbId, courtName: firstPendingReview.courtName } : null;

    const firstName = user?.name?.split(' ')[0] ?? 'there';

    return {
      type: 'success',
      data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null },
      message: 'Dashboard loaded.',
    };
  } catch (error) {
    return {
      type: 'unexpected',
      data: null,
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}
```

---

- [ ] **Step 1: Write the new return type and update the function**

Write the full file as shown above.

- [ ] **Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors in `services/customer-dashboard-service.ts`

- [ ] **Step 3: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "refactor(customer): use discriminated union return type for getCustomerDashboardData"
```

---

## Task 2: Update app/(protected)/customer/page.tsx

**Files:**
- Modify: `app/(protected)/customer/page.tsx:14-28`

**Interfaces:**
- Consumes: `getCustomerDashboardData` returns `GetCustomerDashboardResult`
- Produces: Page component unchanged except destructuring

---

### Code Diffs

#### Import (add `GetCustomerDashboardResult`)

```diff
- import { getCustomerDashboardData } from '@/services/customer-dashboard-service';
- import type { NextBookingData } from '@/services/customer-dashboard-service';
+ import { getCustomerDashboardData, type GetCustomerDashboardResult } from '@/services/customer-dashboard-service';
```

#### Destructuring (lines 14–28)

```diff
  const result = await getCustomerDashboardData();
- if (!('type' in result)) {
-   redirect(FORBIDDEN_PATH);
- }
- if (result.type !== ActionResult.SUCCESS) {
-   redirect(FORBIDDEN_PATH);
- }
- const {
-   nextBooking,
-   pendingReviewCount,
-   firstCourt,
-   firstName,
-   userFullName,
- } = result as unknown as NextBookingData;
+ if (result.type !== 'success') {
+   redirect(FORBIDDEN_PATH);
+ }
+ const {
+   nextBooking,
+   pendingReviewCount,
+   firstCourt,
+   firstName,
+   userFullName,
+ } = result.data;
```

#### Remove unused imports

```diff
- import { ActionResult } from '@/lib/utils/action-result';
```

---

- [ ] **Step 1: Update import**

Change import to include `GetCustomerDashboardResult` type and remove `ActionResult`.

- [ ] **Step 2: Update destructuring**

Use `result.data` instead of `as unknown as NextBookingData`. Use `result.type !== 'success'` instead of `!('type' in result)`.

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors in `app/(protected)/customer/page.tsx`

- [ ] **Step 4: Commit**

```bash
git add app/\(protected\)/customer/page.tsx
git commit -m "refactor(customer): use result.data for dashboard destructuring"
```

---

## Self-Review Checklist

1. **Spec coverage:** Refactor only — no feature spec needed.
2. **Placeholder scan:** No TODOs/TBDs.
3. **Type consistency:** `result.data` is correctly typed as `NextBookingData` — TypeScript narrows on `result.type !== 'success'`.
4. **Architecture:** All branches have `type`, `data`, `message`. Discriminated union is clean and extensible.

---

## Execution Choice

**Plan complete and saved to `docs/superpowers/plans/2026-08-18-getCustomerDashboardData-return-type-refactor.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**

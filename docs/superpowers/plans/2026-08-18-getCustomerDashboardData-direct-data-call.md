# getCustomerDashboardData — Call Data Layer Directly Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `getCustomerDashboardData` in `services/customer-dashboard-service.ts` to call `findCustomerBookings()` directly from `@/data/booking-dto.ts` instead of routing through `@/services/booking-service`, eliminating one layer of import indirection.

**Architecture:** The data layer (`data/*.ts`) returns raw query results. The service layer (`services/*.ts`) holds orchestration logic. The page imports from the service. `findCustomerBookings()` in `data/booking-dto.ts` is a pure data-access function — it takes `userId` and returns `CustomerBookingDTO[]`. The service calls it directly.

**Tech Stack:** Next.js, Prisma, TypeScript

**Spec:** N/A (refactor only)

---

## Global Constraints

- All files use TypeScript strict mode.
- Imports follow the `@/` path alias convention.
- Protected pages assume session auth is already enforced by the route layer.

---

## Current vs Target Import Chain

**Before (service-of-service indirection):**
```
page.tsx
  └─ getCustomerDashboardData()       [services/customer-dashboard-service.ts]
       └─ getCustomerBookings()       [@/services/booking-service]  ← unnecessary middle layer
            └─ requirePermission() + findCustomerBookings()  [@/data/booking-dto]
```

**After (direct data call from service):**
```
page.tsx
  └─ getCustomerDashboardData()       [services/customer-dashboard-service.ts]
       └─ getSessionUserDTO()         [@/data/auth]
       └─ findCustomerBookings()      [@/data/booking-dto]  ← called directly, no service middle
```

Note: `findCustomerBookings()` requires `userId` as argument (from `data/booking-dto.ts:212`), so the service must fetch the user first via `getSessionUserDTO()` and pass `user.id`.

---

## Task 1: Update services/customer-dashboard-service.ts

**Files:**
- Modify: `services/customer-dashboard-service.ts:5`

### Code Diff

```diff
- import { getCustomerBookings } from '@/services/booking-service';
+ import { findCustomerBookings } from '@/data/booking-dto';
```

And update the function body to:
1. Call `getSessionUserDTO()` first to get `user.id`
2. Pass `user.id` directly to `findCustomerBookings(user.id)`

**Full updated file:**

```typescript
// services/customer-dashboard-service.ts
import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { ActionResult } from '@/lib/utils/action-result';
import { findCustomerBookings } from '@/data/booking-dto';  // ← changed from services/booking-service
import type { CustomerBookingDTO } from '@/data/dto-types';

export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: { courtDbId: number; courtName: string } | null;
  firstName: string;
  userFullName: string | null;
}

/**
 * Customer dashboard — composes next booking, pending review count, and
 * first-pending-court for the review CTA.
 *
 * All dashboard computation lives here so the page is a thin async server
 * component that only renders JSX.
 */
export async function getCustomerDashboardData(): Promise<NextBookingData | { type: string; message: string }> {
  const userResult = await getSessionUserDTO();
  if (!userResult) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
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

  return { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null };
}
```

**Interfaces:**
- Consumes: `getSessionUserDTO` from `@/data/auth`, `findCustomerBookings` from `@/data/booking-dto`
- Produces: `getCustomerDashboardData` with the same `NextBookingData` shape; page.tsx import unchanged

---

- [ ] **Step 1: Update the import in services/customer-dashboard-service.ts**

Change line 5 from:
```typescript
import { getCustomerBookings } from '@/services/booking-service';
```
To:
```typescript
import { findCustomerBookings } from '@/data/booking-dto';
```

- [ ] **Step 2: Update the function body**

Replace the `Promise.all` block and `bookingsResult` handling with:

```typescript
const userResult = await getSessionUserDTO();
if (!userResult) {
  return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
}

const bookingsResult = await findCustomerBookings(userResult.id);
const user: SessionUserDTO | null = userResult;
const allBookings: CustomerBookingDTO[] = bookingsResult as unknown as CustomerBookingDTO[];
```

- [ ] **Step 3: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors in `services/customer-dashboard-service.ts` or `app/(protected)/customer/page.tsx`

- [ ] **Step 4: Run the app and verify the customer dashboard page loads**

Run: `npm run dev` — navigate to `/customer`
Expected: Dashboard renders correctly with bookings data

- [ ] **Step 5: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "refactor(customer): call findCustomerBookings directly from data layer"
```

---

## Self-Review Checklist

1. **Spec coverage:** This is a refactor — no feature spec to cover.
2. **Placeholder scan:** No TODOs/TBDs remain.
3. **Type consistency:** `NextBookingData` shape is unchanged; page.tsx import path is unchanged.
4. **Architecture correct:** Data layer (`findCustomerBookings`) returns raw query; service layer (`getCustomerDashboardData`) holds the logic. No data logic in service, no service indirection in data.

---

## Execution Choice

**Plan complete and saved to `docs/superpowers/plans/2026-08-18-getCustomerDashboardData-direct-data-call.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**

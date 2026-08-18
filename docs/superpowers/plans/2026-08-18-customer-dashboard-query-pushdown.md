# Customer Dashboard — Push Filters Into Data Layer

> **For agentic workers:** REQUIRED SUB-KILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move all filtering logic out of `services/customer-dashboard-service.ts` and into `data/booking-dto.ts`. The service composes two `findCustomer*` queries and unpacks the results into the dashboard shape — no JS filtering, sorting, or grouping remains in the service.

**Architecture:** Two new `findCustomer*` queries in the data layer, each owning its own filter/sort/distinct logic:

- `findCustomerNextBooking(userId)` — one row, `status: CONFIRMED`, `(date ASC, startTime ASC)`. Returns `CustomerBookingDTO | null`.
- `findCustomerPendingReviewCourts(userId, now)` — every COMPLETED booking whose `date + endTime` is before `now`, distinct by `courtId`, ordered by `(date ASC, startTime ASC)`. Returns `{ courtDbId: number; courtName: string }[]`. Insertion order matches the "soonest first" requirement.

The service is now a thin assembler: two parallel calls, one `length`, one index access, and the session user.

**Tech Stack:** Next.js, Prisma, TypeScript

**Spec:** N/A (refactor — no behavior change)

---

## Global Constraints

- All files use TypeScript strict mode.
- Imports follow the `@/` path alias convention.
- Naming: `find*` for single-row lookups, `find*` for multi-row with a focused shape, `count*` for counts. See `data/booking-dto.ts:25-31`.
- DTOs are defined in `data/dto-types.ts` and consumed via `lib/dto/booking.ts` for user-facing shapes.
- All filtering, sorting, and distinct-by logic lives in `data/booking-dto.ts`. The service does no filter/sort/group.
- Service keeps `user?.name` reading (it's session/user concern, not booking data).
- Protected pages assume session auth is already enforced by the route layer.

---

## File Structure

| File | Responsibility |
| ---- | -------------- |
| `data/booking-dto.ts` | Add `findCustomerNextBooking` and `findCustomerPendingReviewCourts`. Each query owns its full filter, sort, and distinct logic. |
| `services/customer-dashboard-service.ts` | Compose two queries via `Promise.all`, unpack results into `NextBookingData`. No filter/sort/group code. |
| `app/(protected)/customer/page.tsx` | No change — public shape (`NextBookingData`) is unchanged. |
| `tests/customer-multiple-reviews.spec.ts` | Existing E2E — must still pass; drives the multi-review pending-review card. |
| `tests/customer-bookings-tabs.spec.ts` | Existing E2E — covers the dashboard render path. |

Public shape (`NextBookingData`) and `GetCustomerDashboardResult` remain unchanged. Page, both card components, and E2E tests are unaffected by the internal refactor.

---

## Behavior Contract (must not change)

Verified by re-reading `services/customer-dashboard-service.ts:28-82` and the card components:

1. `nextBooking` — the soonest **CONFIRMED** booking by `(date ASC, startTime ASC)`. `null` if none.
2. `pendingReviewCount` — count of **distinct courts** whose **COMPLETED** booking ended before `now`.
3. `firstCourt` — the soonest (date ASC) such completed booking's `courtDbId` + `courtName`. `null` if none.
4. `firstName` / `userFullName` — derived from the session user.

The current code does NOT filter nextBooking by `date >= now` — `tests/customer-bookings-tabs.spec.ts` and `tests/customer-flow.spec.ts` cover the happy path. We preserve this exact behavior: any CONFIRMED booking, earliest first.

---

## Task 1: Add `findCustomerNextBooking` to `data/booking-dto.ts`

**Files:**
- Modify: `data/booking-dto.ts:212-239` (insert new function after `findCustomerBookings`)

**Interfaces:**
- Consumes: `userId: string`
- Produces: `Promise<CustomerBookingDTO | null>` — `null` when no CONFIRMED booking exists.
- Owns: `status: CONFIRMED` filter, `(date ASC, startTime ASC)` order, single-row limit.

- [ ] **Step 1: Add the function after `findCustomerBookings`**

Insert immediately after the closing `}` of `findCustomerBookings` (line 239):

```typescript
/**
 * Find the next CONFIRMED booking for a customer — soonest by date, with
 * startTime as the tiebreak. Returns `null` when the customer has no
 * CONFIRMED bookings.
 *
 * Used by the customer dashboard to show the next booking card without
 * loading the full booking history.
 */
export async function findCustomerNextBooking(
  userId: string
): Promise<CustomerBookingDTO | null> {
  const row = await prisma.booking.findFirst({
    where: { profile: { userId }, status: BookingStatus.CONFIRMED },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    referenceNumber: row.referenceNumber,
    courtDbId: row.court.id,
    courtUuid: row.court.uuid,
    courtName: row.court.name,
    venue: row.court.location,
    date: formatDate(row.date),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    subtotal: Number(row.subtotal),
    convenienceFee: Number(row.convenienceFee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
  };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors in `data/booking-dto.ts`.

- [ ] **Step 3: Commit**

```bash
git add data/booking-dto.ts
git commit -m "feat(data): add findCustomerNextBooking for dashboard"
```

---

## Task 2: Add `findCustomerPendingReviewCourts` to `data/booking-dto.ts`

**Files:**
- Modify: `data/booking-dto.ts` (insert after the new `findCustomerNextBooking`)

**Interfaces:**
- Consumes: `userId: string`, `now: Date`
- Produces: `Promise<{ courtDbId: number; courtName: string }[]>` — distinct courts with at least one COMPLETED booking whose `date + endTime` ended before `now`, ordered by the soonest such booking per court (date ASC, startTime ASC).
- Owns: `status: COMPLETED` filter, `endAt < now` reduction, distinct-by-courtId, ordering.

- [ ] **Step 1: Add the function**

Insert immediately after `findCustomerNextBooking`:

```typescript
/**
 * Find the distinct courts a customer still owes a review for — i.e. courts
 * that have at least one COMPLETED booking whose `date + endTime` ended
 * before `now`.
 *
 * Returns one entry per court, in the order of the soonest qualifying
 * booking (date ASC, startTime ASC). This means the first entry is the
 * "soonest court to review" — the dashboard's `firstCourt`.
 *
 * The `endAt < now` check is a computed predicate over `date` + `endTime`
 * that Prisma `where` can't express cleanly, so the data layer reduces the
 * row set returned by the query. The result is already distinct and ordered
 * so the caller never has to filter, sort, or group.
 */
export async function findCustomerPendingReviewCourts(
  userId: string,
  now: Date
): Promise<{ courtDbId: number; courtName: string }[]> {
  const rows = await prisma.booking.findMany({
    where: { profile: { userId }, status: BookingStatus.COMPLETED },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    select: {
      date: true,
      endTime: true,
      court: { select: { id: true, name: true } },
    },
  });
  const seen = new Map<number, { courtDbId: number; courtName: string }>();
  for (const b of rows) {
    const endAt = new Date(b.date + 'T' + b.endTime);
    if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
    if (!seen.has(b.court.id)) {
      seen.set(b.court.id, { courtDbId: b.court.id, courtName: b.court.name });
    }
  }
  return Array.from(seen.values());
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add data/booking-dto.ts
git commit -m "feat(data): add findCustomerPendingReviewCourts for dashboard"
```

---

## Task 3: Update `getCustomerDashboardData` to use the new queries

**Files:**
- Modify: `services/customer-dashboard-service.ts`

**Interfaces:**
- Consumes: `findCustomerNextBooking`, `findCustomerPendingReviewCourts` from `@/data/booking-dto`
- Produces: same `GetCustomerDashboardResult` shape — page.tsx and components see no changes.
- The service does no filter, sort, or group. Just two parallel calls + unpacking.

- [ ] **Step 1: Replace the import**

Change line 5 from:
```typescript
import { findCustomerBookings } from '@/data/booking-dto';
```
To:
```typescript
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
} from '@/data/booking-dto';
```

- [ ] **Step 2: Replace the function body**

Replace the entire `try` block (lines 29-74) with the new body:

```typescript
  try {
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return { type: 'unauthorized', data: null, message: 'Please log in to view your dashboard.' };
    }

    // All filtering, sorting, and distinct-by logic lives in the data
    // layer. The service just composes two queries and unpacks the result
    // into the dashboard shape.
    const [nextBooking, pendingReviewCourts] = await Promise.all([
      findCustomerNextBooking(userResult.id),
      findCustomerPendingReviewCourts(userResult.id, new Date()),
    ]);

    const pendingReviewCount = pendingReviewCourts.length;
    const firstCourt = pendingReviewCourts[0] ?? null;

    const firstName = userResult?.name?.split(' ')[0] ?? 'there';
    const userFullName = userResult?.name ?? null;

    return {
      type: 'success',
      data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName },
      message: 'Dashboard loaded.',
    };
```

Keep the `catch` block (lines 75-81) and the closing `}` of the function unchanged.

- [ ] **Step 3: Remove unused imports**

After the edits, these imports are no longer used in the service:

- Line 3: `import { BookingStatus } from '@/prisma/generated/prisma/enums';` — DELETE
- Line 6: `import type { CustomerBookingDTO } from '@/data/dto-types';` — DELETE

Delete both lines.

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors. The removed imports should not leave any dangling references.

- [ ] **Step 5: Run ESLint**

Run: `npm run lint`
Expected: No warnings or errors in `services/customer-dashboard-service.ts`.

- [ ] **Step 6: Smoke-test the dashboard**

Run: `npm run dev` and navigate to `/customer` (sign in as a customer first).
Expected:
- "Next Booking" card renders the soonest CONFIRMED booking (or empty state if none).
- "Pending Reviews" card shows the count of distinct courts with past completed bookings, and the "Review now" CTA targets the soonest such court.

- [ ] **Step 7: Run the existing E2E tests**

Run: `npx playwright test tests/customer-multiple-reviews.spec.ts tests/customer-bookings-tabs.spec.ts`
Expected: All pass (multi-review + tab flows are the two contracts that cover the dashboard).

- [ ] **Step 8: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "refactor(customer): push dashboard filters into data layer

Replace findCustomerBookings + in-memory filter/sort/group with two
focused queries in the data layer:

- findCustomerNextBooking — one row, status CONFIRMED, ordered by date
  ASC, startTime ASC.
- findCustomerPendingReviewCourts — distinct courts with at least one
  COMPLETED booking that ended before now, ordered by soonest first.

The service no longer filters, sorts, or groups — it just composes the
two queries and unpacks the result into the dashboard shape. Drops the
[...allBookings] spread (which existed only to avoid mutating the
shared array during in-place sort) and the Map-based group-by.
Behavior unchanged."
```

---

## Self-Review Checklist

1. **Spec coverage:** No feature spec — pure refactor. Behavior frozen by the contract in **Behavior Contract** above and verified by the two E2E tests.
2. **Placeholder scan:** No `TODO` / `TBD` / "implement later" markers.
3. **Type consistency:** `findCustomerNextBooking` returns `CustomerBookingDTO | null` (matches the `nextBooking` field of `NextBookingData`). `findCustomerPendingReviewCourts` returns `{ courtDbId: number; courtName: string }[]` (matches the `firstCourt` field and `pendingReviewCount` via `.length`).
4. **Import consistency:** `BookingStatus` and `CustomerBookingDTO` are removed from the service import (they're only used inside the data layer now).
5. **No callsite churn:** `getCustomerDashboardData`'s return type (`GetCustomerDashboardResult`) and `NextBookingData` are byte-for-byte unchanged. `app/(protected)/customer/page.tsx` and the two card components are untouched.
6. **No filter/sort/group in service:** The service body has zero `.filter()`, `.sort()`, `.map()`, or `new Map()`. All that logic lives in `data/booking-dto.ts`.
7. **Spread removed:** The `[...allBookings]` and `[...pendingReviewsList]` spreads are gone.
8. **Sort pushed down:** `orderBy: [{ date: 'asc' }, { startTime: 'asc' }]` is set in both queries; `findCustomerPendingReviewCourts` also preserves insertion order via `Map` so the first index is the soonest court.
9. **Filter pushed down:** `status: CONFIRMED` and `status: COMPLETED` are in SQL; the "ended before now" reduction lives in `findCustomerPendingReviewCourts` (where the booking data lives).

---

## Execution Choice

**Plan complete and saved to `docs/superpowers/plans/2026-08-18-customer-dashboard-query-pushdown.md`. Two execution options:**

**1. Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.

**2. Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

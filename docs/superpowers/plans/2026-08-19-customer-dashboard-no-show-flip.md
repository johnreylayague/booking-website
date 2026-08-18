# Customer Dashboard Auto-Flip on `/customer` Load — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mirror the bookings-page auto-flip on the dashboard: when `/customer` loads, scan the user's expired CONFIRMED bookings and flip them to NO_SHOW so the "Next Booking" card no longer surfaces a past booking.

**Architecture:** Reuse the data functions added in `2026-08-19-customer-no-show-action.md` (`findExpiredConfirmedBookingsByUserId`, `markBookingsNoShowByIds`) inside `getCustomerDashboardData`. Service-layer addition only.

**Tech Stack:** Next.js App Router, Prisma, ServiceResult pattern

**Spec:** None — greenfield feature.

---

## Background

| Already shipped | Where |
|---|---|
| `findExpiredConfirmedBookingsByUserId` | `data/booking-dto.ts` — PHT-aware |
| `markBookingsNoShowByIds` | `data/booking-dto.ts` — bulk `updateMany` |
| Auto-flip on `/customer/bookings` | `services/customer-booking-service.ts:getCustomerBookingsPageData` |

`getCustomerDashboardData` (services/customer-dashboard-service.ts:21) calls `findCustomerNextBooking` (data/booking-dto.ts:308). That returns the soonest CONFIRMED booking, ordered by `date ASC, startTime ASC`. If the soonest is already past, it still surfaces — until the user visits `/customer/bookings` to trigger the flip.

---

## Layer Pattern

| Layer | Folder | Responsibility |
|---|---|---|
| Data | `data/booking-dto.ts` | Raw Prisma queries — already in place |
| Service | `services/` | Auth + composes data layer + business rules |

---

## Task 1: Add auto-flip to `getCustomerDashboardData`

**Files:**
- Modify: `services/customer-dashboard-service.ts`

**Layer:** Service — composes data + applies business rule.

**Behavior:** Inside the service's `try` block (after the user check, before the existing `Promise.all`):
1. Find the user's expired CONFIRMED bookings via `findExpiredConfirmedBookingsByUserId`.
2. If any exist, batch-flip them via `markBookingsNoShowByIds`.
3. Then run the existing `Promise.all` so the dashboard reflects the flip — the next booking will either be `null` (no more upcoming) or the next-future CONFIRMED booking.

**Interface (unchanged):**
- `getCustomerDashboardData(): Promise<GetCustomerDashboardResult>`

**Implementation:**

```ts
// at the top of services/customer-dashboard-service.ts, alongside the existing imports:
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
} from '@/data/booking-dto';

// inside the try block, after `if (!userResult) { ... }`, before the existing Promise.all:

const expired = await findExpiredConfirmedBookingsByUserId(userResult.id);
if (expired.length > 0) {
  await markBookingsNoShowByIds(expired.map((b) => b.id));
}

const [nextBooking, pendingReviewCourts] = await Promise.all([
  findCustomerNextBooking(userResult.id),
  findCustomerPendingReviewCourts(userResult.id, new Date()),
]);
```

**Why this works:** `findCustomerNextBooking` filters `status: BookingStatus.CONFIRMED`. After the flip, the next render either returns `null` (no more upcoming) or a future CONFIRMED booking — never the just-flipped past one.

**Failure handling:** Both data-layer calls bubble exceptions to the existing `try/catch → UNEXPECTED` branch. No additional error handling needed.

Commit message: `feat(dashboard): auto-flip expired CONFIRMED bookings on dashboard load`

---

## Self-Review Checklist

- [ ] `findExpiredConfirmedBookingsByUserId` and `markBookingsNoShowByIds` imported alongside the existing two data functions
- [ ] Auto-flip runs before the existing `Promise.all` so the response reflects it
- [ ] `userResult.id` is the lookup key (no extra ownership check needed — query is user-scoped)
- [ ] Flip failures bubble to existing `try/catch → UNEXPECTED` branch
- [ ] The dashboard's `nextBooking` is `null` if there are no more future CONFIRMED bookings after the flip

# Customer Self No-Show Auto-Flip on Dashboard Refresh — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** When the dashboard loads, if the "Next Booking" card shows a booking whose date is past today's date and is still CONFIRMED, auto-flip that booking to NO_SHOW and refresh.

**Architecture:** Dashboard service fetches the next booking; if past + CONFIRMED, the service flips it to NO_SHOW and re-fetches the next booking before returning. The "Next Booking" card then reflects either null (no more upcoming) or the next future booking.

**Tech Stack:** Next.js App Router, Prisma, ServiceResult pattern

**Spec:** None — greenfield feature.

---

## Layer Pattern

| Layer | Folder | Responsibility |
|---|---|---|
| Data | `data/booking-dto.ts` | Raw Prisma queries — no auth, no business logic |
| Service | `services/` | Auth + composes data layer + business rules (e.g. auto-flip past next booking) |

**Reference example:** `getCustomerDashboardData` in `services/customer-dashboard-service.ts:21`.

**Why only the "Next Booking":** The dashboard only surfaces one booking — `findCustomerNextBooking` (data/booking-dto.ts:308) returns the soonest CONFIRMED booking for the user, ordered by `date ASC`. If that one is already past today, it should not be shown. Flipping it lets the next render either show a later upcoming booking or null.

---

## Task 1: Add `markBookingNoShowById` data function

**Files:**
- Modify: `data/booking-dto.ts` (near line 800, beside existing `markBookingNoShow`)

**Layer:** Data — raw update query.

**Interface:**
- `markBookingNoShowById(bookingId: string): Promise<void>`

```ts
export async function markBookingNoShowById(bookingId: string): Promise<void> {
  await prisma.booking.update({
    where: { id: bookingId },
    data: { status: BookingStatus.NO_SHOW, checkedInAt: null },
  });
}
```

Commit message: `feat(booking): add markBookingNoShowById for next-booking auto-flip`

---

## Task 2: Add auto-flip to `getCustomerDashboardData`

**Files:**
- Modify: `services/customer-dashboard-service.ts`

**Layer:** Service — composes data + applies business rule.

**Behavior:** After fetching `nextBooking` via `findCustomerNextBooking`, check whether it is past today. If yes, flip it to NO_SHOW via `markBookingNoShowById`, then re-fetch `nextBooking` so the response reflects the flip. Then return the rest of the dashboard data.

**Interface (unchanged):**
- `getCustomerDashboardData(): Promise<GetCustomerDashboardResult>`

**Implementation:**

```ts
// inside the try block, after the user check, before the rest of the dashboard work:

const today = new Date(new Date().toDateString());

let nextBooking = await findCustomerNextBooking(userResult.id);

if (nextBooking && new Date(nextBooking.date) < today) {
  await markBookingNoShowById(nextBooking.id);
  // Re-fetch so the dashboard reflects the flip (or null if no other upcoming)
  nextBooking = await findCustomerNextBooking(userResult.id);
}

const pendingReviewCourts = await findCustomerPendingReviewCourts(
  userResult.id,
  new Date()
);

const pendingReviewCount = pendingReviewCourts.length;
const firstCourt = pendingReviewCourts[0] ?? null;

const firstName = userResult.name.split(' ')[0] ?? 'there';
const userFullName = userResult.name;

return {
  type: ActionResult.SUCCESS,
  data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName },
  message: 'Dashboard loaded.',
};
```

**Notes:**
- Re-fetching `findCustomerNextBooking` after the flip picks up the next-future CONFIRMED booking (or `null`).
- `markBookingNoShowById` failures bubble to the existing `try/catch → UNEXPECTED` branch.
- `today` is computed via `new Date(new Date().toDateString())` to match the project's date-only convention (strips the time-of-day portion).

Commit message: `feat(dashboard): auto-flip past CONFIRMED next booking to NO_SHOW`

---

## Self-Review Checklist

- [ ] `markBookingNoShowById` uses `booking.id` not `referenceNumber`
- [ ] Auto-flip triggers only when `nextBooking.date < today` (not on future or completed bookings)
- [ ] After flip, `nextBooking` is re-fetched so the response reflects the change
- [ ] Flip failures bubble to the existing `try/catch → UNEXPECTED` branch (no extra error handling)
- [ ] `userResult` is no longer optional — the `?.` chains on `name` are removed
- [ ] No `!` non-null assertions

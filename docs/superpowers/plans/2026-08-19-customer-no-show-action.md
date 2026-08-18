# Customer Self No-Show Auto-Flip on Bookings Page Load — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** When `/customer/bookings` loads, scan the user's `status: CONFIRMED` bookings where the booking's end time has already passed (PHT). Flip those to `NO_SHOW` so they no longer appear in the "Upcoming" tab.

**Architecture:** Service layer detects expired-but-not-flipped CONFIRMED bookings for the user, flips them in one batch via `updateMany`, then re-fetches the grouped bookings before returning.

**Tech Stack:** Next.js App Router, Prisma, ServiceResult pattern

**Spec:** None — greenfield feature.

---

## Schema Verification (from MySQL `court_booking.booking`)

| Column | Type | Notes |
|---|---|---|
| `date` | `DATE` | date-only |
| `startTime` | `TIME` | `"HH:mm:ss"` — Prisma maps to a Date with UTC fields = PHT hour |
| `endTime` | `TIME` | same as `startTime` |
| `status` | `enum` | `'CONFIRMED' \| 'CANCELLED' \| 'COMPLETED' \| 'REFUNDED' \| 'CHECKED_IN' \| 'NO_SHOW'` |
| `checkedInAt` | `datetime(3)` nullable | reset to `null` on no-show flip |

**Timezone rule:** All wall-clock comparisons use **PHT (Asia/Manila, UTC+8)**. `endTime` stores PHT time-of-day. `date` stores PHT date.

**Existing PHT helpers** — reuse from `lib/cashier/sweep-expired-bookings.ts`:
- `todayInVenueTz(): string` → `"yyyy-MM-dd"` in PHT (line 9)
- `buildPhtMidnightUtc(ymd: string): Date` → Date at PHT midnight (line 32)
- `nowPhtTimeString(): string` → `"HH:mm:ss"` in PHT (line 107)

These are currently module-private. **Task 1 exports them** so the data layer can import.

---

## Layer Pattern

| Layer | Folder | Responsibility |
|---|---|---|
| Data | `data/booking-dto.ts` | Raw Prisma queries — no auth, no business logic |
| Service | `services/` | Auth + composes data layer + business rules |

**Reference example:** `sweepExpiredBookingsToNoShow` in `lib/cashier/sweep-expired-bookings.ts:132` — same logic, cashier-side.

---

## Task 1: Export PHT helpers from `lib/cashier/sweep-expired-bookings.ts`

**Files:**
- Modify: `lib/cashier/sweep-expired-bookings.ts:9-33, 107-113`

**Why:** The data layer needs `todayInVenueTz`, `buildPhtMidnightUtc`, and `nowPhtTimeString` to do timezone-correct comparisons. They're currently module-private — export them.

**Change:**

```ts
// Add `export` to each function signature
export function todayInVenueTz(): string { /* unchanged */ }
export function buildPhtMidnightUtc(ymd: string): Date { /* unchanged */ }
export function nowPhtTimeString(): string { /* unchanged */ }
```

Commit message: `refactor(cashier): export PHT time helpers for reuse`

---

## Task 2: Add `findExpiredConfirmedBookingsByUserId` data function

**Files:**
- Modify: `data/booking-dto.ts` (near line 308, beside `findCustomerNextBooking`)

**Layer:** Data — read-only query.

**Interface:**
- `findExpiredConfirmedBookingsByUserId(userId: string): Promise<{ id: string }[]>`

**Implementation:**

```ts
import {
  todayInVenueTz,
  buildPhtMidnightUtc,
  nowPhtTimeString,
} from '@/lib/cashier/sweep-expired-bookings';

export async function findExpiredConfirmedBookingsByUserId(
  userId: string
): Promise<{ id: string }[]> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);
  const nowPhtTime = nowPhtTimeString(); // "HH:mm:ss" PHT

  return prisma.booking.findMany({
    where: {
      status: BookingStatus.CONFIRMED,
      profile: { userId },
      // Expired = (date < todayDate) OR (date == todayDate AND endTime <= nowPhtTime)
      OR: [
        { date: { lt: todayDate } },
        {
          // DATE_FORMAT lets us compare date as yyyy-MM-dd string.
          date: todayDate,
          endTime: { lte: nowPhtTime },
        },
      ],
    },
    select: { id: true },
  });
}
```

**Why each piece:**
- `todayInVenueTz()` → today's date in PHT (avoids UTC-date mismatch around midnight PHT)
- `buildPhtMidnightUtc(todayYmd)` → `Date` for Prisma's `date: { lt: ... }` compare
- `nowPhtTimeString()` → `"HH:mm:ss"` PHT for Prisma's `endTime: { lte: ... }` compare
- `lte` (not `lt`) so a booking ending exactly at `now` is correctly expired
- `endTime` TIME compare receives the `"HH:mm:ss"` string directly — Prisma serializes as a TIME literal

Commit message: `feat(booking): add findExpiredConfirmedBookingsByUserId with PHT compare`

---

## Task 3: Add `markBookingsNoShowByIds` data function

**Files:**
- Modify: `data/booking-dto.ts` (near line 800, beside existing `markBookingNoShow`)

**Layer:** Data — bulk update query.

**Interface:**
- `markBookingsNoShowByIds(bookingIds: string[]): Promise<void>`

```ts
export async function markBookingsNoShowByIds(
  bookingIds: string[]
): Promise<void> {
  if (bookingIds.length === 0) return;
  await prisma.booking.updateMany({
    where: { id: { in: bookingIds } },
    data: { status: BookingStatus.NO_SHOW, checkedInAt: null },
  });
}
```

Commit message: `feat(booking): add markBookingsNoShowByIds for batch flip`

---

## Task 4: Add auto-flip to `getCustomerBookingsPageData`

**Files:**
- Modify: `services/customer-booking-service.ts`

**Layer:** Service — composes data + applies business rule.

**Behavior:** Inside the service's `try` block (after the user check, before composing the response):
1. Find the user's expired CONFIRMED bookings via `findExpiredConfirmedBookingsByUserId`.
2. If any exist, batch-flip them via `markBookingsNoShowByIds`.
3. Then call `findCustomerBookings` (the existing data function) so the response reflects the flip.

**Interface (unchanged):**
- `getCustomerBookingsPageData(): Promise<...>`

**Implementation:**

```ts
// inside the try block, after `if (!userResult) { ... }`, before the existing query:

const expired = await findExpiredConfirmedBookingsByUserId(userResult.id);
if (expired.length > 0) {
  await markBookingsNoShowByIds(expired.map((b) => b.id));
}

const grouped = await findCustomerBookings(userResult.id);
const { upcoming, past, cancelled } = grouped;
```

**Note on tab placement of flipped bookings:** `findCustomerBookings` (data/booking-dto.ts:282-297) routes only `CONFIRMED` → `upcoming`. Flipped `NO_SHOW` bookings fall through to `cancelled` (the if-chain has no `NO_SHOW` branch). If you'd rather route NO_SHOW → past, add that branch in `findCustomerBookings` as part of this task. Default: keep current behaviour.

Commit message: `feat(customer-booking): auto-flip expired CONFIRMED bookings on bookings page load`

---

## Self-Review Checklist

- [ ] PHT helpers exported from `lib/cashier/sweep-expired-bookings.ts`
- [ ] `findExpiredConfirmedBookingsByUserId` uses PHT helpers (not UTC-based `formatTime`)
- [ ] `OR: [{ date: lt todayDate }, { date: todayDate, endTime: lte nowPhtTime }]` matches reference
- [ ] TIME compare uses full `"HH:mm:ss"` string
- [ ] `markBookingsNoShowByIds` short-circuits on empty array
- [ ] Service composes the two data functions before the existing `findCustomerBookings` call
- [ ] Flip failures bubble to existing `try/catch → UNEXPECTED` branch
- [ ] Flipped bookings no longer appear in `upcoming`

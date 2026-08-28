# PHT Date Hygiene — Replace Bare `new Date()` with PHT-Aware Utilities

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace bare `new Date()` used for business logic with PHT-aware alternatives. Fix inconsistent display formatting too.

**Architecture:** Add a `nowPht(): Date` helper to `utils/date-format.ts` (which already imports from `@date-fns/tz`), then use it everywhere `new Date()` is used for "now" comparisons. Display formatting uses `formatVenueDate` for consistency.

**Tech Stack:** `@date-fns/tz`, `date-fns`, `constants/timezone.ts`, `utils/date-format.ts`, `utils/operating-hours-pht.ts`

---

## Verified Import Status Per File

| File                                                        | Already imports TZDate/TIME_ZONE? | Notes                                             |
| ----------------------------------------------------------- | --------------------------------- | ------------------------------------------------- |
| `utils/date-format.ts`                                      | ✅ Yes                            | `TZDate`, `TIME_ZONE` already there               |
| `data/booking-dto.ts`                                       | ✅ Yes                            | `TZDate`, `TIME_ZONE` already there (line 11-12)  |
| `utils/cashier-filter.ts`                                   | ❌ No                             | Only imports `BookingStatus`, `CashierRowStatus`  |
| `services/booking-service.ts`                               | ❌ No                             | Imports from `operating-hours-pht` but not TZDate |
| `services/customer-dashboard-service.ts`                    | ❌ No                             | Only imports from `booking-dto` and types         |
| `app/(protected)/cashier/pos/_components/checkout-card.tsx` | ❌ No                             | No date utils imported                            |
| `app/(protected)/cashier/revenue/_lib/date-range.ts`        | ❌ No                             | Uses manual +8h offset                            |

---

## Task 1: Add `nowPht()` to `utils/date-format.ts`

**Files:**

- Modify: `utils/date-format.ts`

**Interfaces:**

- Consumes: `TIME_ZONE` constant (already imported)
- Produces: `nowPht(): Date` — current moment as a `TZDate` in Asia/Manila

- [ ] **Step 1: Read the current file to find where to insert**

Find the end of the exported functions (after `isPhtTimeBefore`, around line 87).

- [ ] **Step 2: Add `nowPht()` export**

```typescript
/** Current instant in PHT (Asia/Manila). Use for all "now" comparisons. */
export function nowPht(): Date {
  return TZDate.tz(TIME_ZONE);
}
```

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add utils/date-format.ts
git commit -m "feat(date-format): add nowPht() helper for PHT-aware now"
```

---

## Task 2: Fix `past-end-time.ts`

**Files:**

- Modify: `app/(protected)/customer/bookings/_lib/past-end-time.ts`

**Note:** `b.date` and `b.endTime` are strings (`'yyyy-MM-dd'`, `'HH:mm:ss'`), so the left-hand side `new Date(\`${b.date}T${b.endTime}\`)`is already correctly parsed as UTC — only the right-hand side`new Date()` needs fixing.

**Interfaces:**

- Consumes: `CustomerBookingDTO` (unchanged)
- Produces: `pastEndTime(b: CustomerBookingDTO): boolean` (same signature)

- [ ] **Step 1: Replace the import and function body**

```typescript
// app/(protected)/customer/bookings/_lib/past-end-time.ts
import { nowPht } from '@/utils/date-format';
import type { CustomerBookingDTO } from '@/data/booking-dto';

/** Returns true when the booking's end time has already passed in PHT. */
export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < nowPht();
}
```

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/customer/bookings/_lib/past-end-time.ts"
git commit -m "fix(customer): use nowPht() in pastEndTime"
```

---

## Task 3: Fix `utils/cashier-filter.ts`

**Files:**

- Modify: `utils/cashier-filter.ts`

**Interfaces:**

- Consumes: `CashierRowStatus | 'all'`
- Produces: `{ statuses: BookingStatus[]; startAtFilter: Date | null }` (same; value is now PHT-anchored)

- [ ] **Step 1: Add import**

```typescript
// utils/cashier-filter.ts — add at top
import { nowPht } from '@/utils/date-format';
```

- [ ] **Step 2: Replace `new Date()` on line 19**

```typescript
// utils/cashier-filter.ts:18-19
if (status === 'upcoming') {
  return { statuses: [BookingStatus.CONFIRMED], startAtFilter: nowPht() };
}
```

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add utils/cashier-filter.ts
git commit -m "fix(cashier): use nowPht() in upcoming filter"
```

---

## Task 4: Fix `data/booking-dto.ts` — `toRowStatus`

**Files:**

- Modify: `data/booking-dto.ts` — `toRowStatus` function (~line 720)

**Interfaces:**

- Consumes: `BookingStatus`, `startAt: Date`
- Produces: `CashierRowStatus` (same)

- [ ] **Step 1: Add import**

Check top of file — `TZDate` and `TIME_ZONE` are already imported (lines 11-12). Add `nowPht` instead:

```typescript
// data/booking-dto.ts — imports section (around line 9)
import { formatYmdPht, nowPht } from '@/utils/date-format';
```

- [ ] **Step 2: Fix `toRowStatus` (~line 724)**

```typescript
// data/booking-dto.ts:724
export function toRowStatus(
  status: BookingStatus,
  startAt: Date
): CashierRowStatus {
  if (status === BookingStatus.CONFIRMED && startAt > nowPht()) {
    return 'upcoming';
  }
  return status as CashierRowStatus;
}
```

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add data/booking-dto.ts
git commit -m "fix(booking-dto): use nowPht() in toRowStatus"
```

---

## Task 5: Fix `services/booking-service.ts` (4 locations)

**Files:**

- Modify: `services/booking-service.ts` — 4 locations

**Interfaces:**

- Consumes: Booking record fields, `nowPht` from `@/utils/date-format`
- Produces: `cancelBookingForUser`, `checkInBooking`, `getCashierBookingsPage` (same behaviors, PHT-correct now)

- [ ] **Step 1: Add imports**

Find the import block near the top (around line 19). Add `nowPht` to the existing `date-format` import, and add `TZDate`/`TIME_ZONE`:

```typescript
// services/booking-service.ts — add new imports
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
// Update existing date-format import to include nowPht:
import { todayYmdPht, nowPht } from '@/utils/date-format';
```

- [ ] **Step 2: Fix `getCashierBookingsPage` — upcoming filter post-query (~line 400)**

```typescript
// services/booking-service.ts:400
// BEFORE:
return new Date(row.startAt) > startAtFilter;
// AFTER:
return new Date(row.startAt).getTime() > startAtFilter.getTime();
```

`startAtFilter` is now a `TZDate` (from Task 3), so direct `>` comparison won't work — use `.getTime()` on both sides.

- [ ] **Step 3: Fix `cancelBookingForUser` (~lines 828-829)**

```typescript
// services/booking-service.ts:828-829
// BEFORE:
const startAt = new Date(`${booking.date}T${booking.startTime}`);
if (Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
// AFTER:
const startAt = new Date(`${booking.date}T${booking.startTime}`);
if (Number.isNaN(startAt.getTime()) || startAt <= nowPht()) {
```

- [ ] **Step 4: Fix `checkInBooking` (~lines 908-912)**

```typescript
// services/booking-service.ts:908-912
// BEFORE:
const now = new Date();
const startAt = new Date(booking.startAt);
const endAt = new Date(booking.endAt);

if (now < startAt) {
// AFTER:
const now = nowPht();
const startAt = new Date(booking.startAt);
const endAt = new Date(booking.endAt);

if (now < startAt) {
```

The `now < startAt` and `now >= endAt` comparisons on lines 912 and 917 already use `Date` objects, so they work correctly once `now` is a `TZDate`.

- [ ] **Step 5: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add services/booking-service.ts
git commit -m "fix(booking-service): use nowPht() for cancel/check-in/upcoming comparisons"
```

---

## Task 6: Fix `services/customer-dashboard-service.ts`

**Files:**

- Modify: `services/customer-dashboard-service.ts` — line 46

**Interfaces:**

- Consumes: `user.id`, `nowPht()` (new import)
- Produces: `getCustomerDashboardData` result (same)

- [ ] **Step 1: Add import**

```typescript
// services/customer-dashboard-service.ts — add at top
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
```

- [ ] **Step 2: Replace `new Date()` at line 46**

```typescript
// services/customer-dashboard-service.ts:46
// BEFORE:
findCustomerPendingReviewCourts(user.id, new Date()),
// AFTER:
findCustomerPendingReviewCourts(user.id, TZDate.tz(TIME_ZONE)),
```

Note: This file doesn't import from `date-format` so uses `TZDate.tz(TIME_ZONE)` directly — equivalent to `nowPht()`.

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "fix(customer-dashboard): use TZDate for pending review filter"
```

---

## Task 7: Fix `checkout-card.tsx` display formatting

**Files:**

- Modify: `app/(protected)/cashier/pos/_components/checkout-card.tsx` — lines 99-107

**Interfaces:**

- Consumes: `date: string` (`'yyyy-MM-dd'`), `hasHours: boolean`
- Produces: `dateLabel: string` (same display format, but PHT-consistent)

- [ ] **Step 1: Add import**

```typescript
// checkout-card.tsx — add at top
import { formatVenueDate } from '@/utils/date-format';
```

- [ ] **Step 2: Replace `toLocaleDateString` with `formatVenueDate`**

```typescript
// checkout-card.tsx:99-107
// BEFORE:
const dateLabel = hasHours
  ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  : '—';
// AFTER:
const dateLabel = hasHours
  ? formatVenueDate(new Date(`${date}T00:00:00Z`))
  : '—';
```

`formatVenueDate` uses `Intl.DateTimeFormat` pinned to PHT (`Asia/Manila`) — fixes both timezone consistency and locale consistency.

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add "app/(protected)/cashier/pos/_components/checkout-card.tsx"
git commit -m "fix(pos): use formatVenueDate in checkout-card"
```

---

## Task 8: Fix `date-range.ts` manual offset

**Files:**

- Modify: `app/(protected)/cashier/revenue/_lib/date-range.ts`

**Interfaces:**

- Consumes: nothing (uses system clock)
- Produces: `venueToday(): Date`, `defaultFrom(): string`, `defaultTo(): string` (same signatures)

- [ ] **Step 1: Replace implementation**

```typescript
// app/(protected)/cashier/revenue/_lib/date-range.ts
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

export function venueToday(): Date {
  // Returns "now" as a TZDate in PHT. Its getTime() is UTC milliseconds,
  // so Date arithmetic (setMonth etc.) on the result works correctly.
  return TZDate.tz(TIME_ZONE);
}
```

`defaultFrom()` and `defaultTo()` already call `venueToday()` and do `setMonth`/`getFullYear` arithmetic — no changes needed there.

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/cashier/revenue/_lib/date-range.ts"
git commit -m "refactor(revenue): use TZDate for venueToday instead of manual +8h offset"
```

---

## Self-Review Checklist

- [ ] Task 1: `nowPht()` added to `utils/date-format.ts` ✓
- [ ] Task 2: `past-end-time.ts` uses `nowPht()` (right side only; left side was already correct with string interpolation) ✓
- [ ] Task 3: `cashier-filter.ts` imports `nowPht` and uses it for `startAtFilter` ✓
- [ ] Task 4: `booking-dto.ts` imports `nowPht` and uses it in `toRowStatus` ✓
- [ ] Task 5: `booking-service.ts` imports `TZDate`, `TIME_ZONE`, `nowPht`; all 3 locations fixed ✓
- [ ] Task 6: `customer-dashboard-service.ts` imports `TZDate`/`TIME_ZONE` and uses it ✓
- [ ] Task 7: `checkout-card.tsx` uses `formatVenueDate` instead of `toLocaleDateString('UTC')` ✓
- [ ] Task 8: `date-range.ts` uses `TZDate.tz(TIME_ZONE)` instead of manual `Date.now() + 8h` ✓
- [ ] All files pass `tsc --noEmit` ✓
- [ ] No `new Date()` calls remain in any modified file for business-logic comparisons ✓

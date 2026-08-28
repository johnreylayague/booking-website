# PHT Date Hygiene — Replace Bare `new Date()` with PHT-Aware Utilities

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace bare `new Date()` used for business logic (comparisons, "now" timestamps) with PHT-aware alternatives using `@date-fns/tz` (`TZDate`) or the existing `getCurrentPhtHour()` utility. Fixes display formatting inconsistencies while we're at it.

**Architecture:** The codebase already has a PHT timezone infrastructure — `TZDate` from `@date-fns/tz`, `TIME_ZONE = 'Asia/Manila'` in `constants/timezone.ts`, and `getCurrentPhtHour()` in `utils/operating-hours-pht.ts`. We replace raw `new Date()` calls in business logic with the appropriate existing utility.

**Tech Stack:** `@date-fns/tz`, `date-fns`, `constants/timezone.ts`, `utils/date-format.ts`, `utils/operating-hours-pht.ts`

---

## Files to Modify

| File                                                        | Lines                 | What to change                               |
| ----------------------------------------------------------- | --------------------- | -------------------------------------------- |
| `app/(protected)/customer/bookings/_lib/past-end-time.ts`   | 5                     | `new Date()` on both sides → PHT-aware       |
| `utils/cashier-filter.ts`                                   | 19                    | `new Date()` → `TZDate.tz(TIME_ZONE)`        |
| `data/booking-dto.ts`                                       | 724                   | `new Date()` → `TZDate.tz(TIME_ZONE)`        |
| `services/booking-service.ts`                               | 400, 828-829, 908-910 | `new Date()` comparisons → PHT-aware         |
| `services/customer-dashboard-service.ts`                    | 46                    | `new Date()` → PHT-aware                     |
| `app/(protected)/cashier/pos/_components/checkout-card.tsx` | 100                   | `toLocaleDateString` UTC → `formatVenueDate` |
| `app/(protected)/cashier/revenue/_lib/date-range.ts`        | 7                     | manual +8h offset → `TZDate.tz(TIME_ZONE)`   |

---

## Task 1: Fix `past-end-time.ts`

**Files:**

- Modify: `app/(protected)/customer/bookings/_lib/past-end-time.ts`

**Interfaces:**

- Consumes: `CustomerBookingDTO` (unchanged)
- Produces: `pastEndTime(b: CustomerBookingDTO): boolean` (same signature)

- [ ] **Step 1: Read the current file**

```typescript
// app/(protected)/customer/bookings/_lib/past-end-time.ts
import type { CustomerBookingDTO } from '@/data/booking-dto';

export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < new Date();
}
```

- [ ] **Step 2: Replace with PHT-aware version**

```typescript
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import type { CustomerBookingDTO } from '@/data/booking-dto';

/** Returns true when the booking's end time has already passed in PHT. */
export function pastEndTime(b: CustomerBookingDTO): boolean {
  const endMs = new Date(`${b.date}T${b.endTime}`).getTime();
  const nowPht = TZDate.tz(TIME_ZONE).getTime();
  return endMs < nowPht;
}
```

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add "app/(protected)/customer/bookings/_lib/past-end-time.ts"
git commit -m "fix(customer): use PHT-aware now in pastEndTime"
```

---

## Task 2: Fix `utils/cashier-filter.ts`

**Files:**

- Modify: `utils/cashier-filter.ts`

**Interfaces:**

- Consumes: `CashierRowStatus | 'all'`
- Produces: `{ statuses: BookingStatus[]; startAtFilter: Date | null }` (same signature, `startAtFilter` is now a PHT-anchored Date)

- [ ] **Step 1: Read the current file**

```typescript
// utils/cashier-filter.ts:18-19
if (status === 'upcoming') {
  return { statuses: [BookingStatus.CONFIRMED], startAtFilter: new Date() };
}
```

- [ ] **Step 2: Add import and replace `new Date()`**

```typescript
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

// ... inside translateCashierStatusFilter ...
if (status === 'upcoming') {
  return {
    statuses: [BookingStatus.CONFIRMED],
    startAtFilter: TZDate.tz(TIME_ZONE),
  };
}
```

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add utils/cashier-filter.ts
git commit -m "fix(cashier): use PHT now in upcoming filter"
```

---

## Task 3: Fix `data/booking-dto.ts` — `toRowStatus`

**Files:**

- Modify: `data/booking-dto.ts:720-728` (the `toRowStatus` function)

**Interfaces:**

- Consumes: `BookingStatus`, `startAt: Date`
- Produces: `CashierRowStatus` (same signature, "now" is PHT-anchored)

- [ ] **Step 1: Check imports at top of `booking-dto.ts`**

Find whether `TZDate` or `TIME_ZONE` is already imported. If not, add them.

- [ ] **Step 2: Replace the comparison**

```typescript
// data/booking-dto.ts — toRowStatus function
export function toRowStatus(
  status: BookingStatus,
  startAt: Date
): CashierRowStatus {
  if (status === BookingStatus.CONFIRMED && startAt > TZDate.tz(TIME_ZONE)) {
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
git commit -m "fix(booking-dto): use PHT now in toRowStatus"
```

---

## Task 4: Fix `services/booking-service.ts`

**Files:**

- Modify: `services/booking-service.ts` — 4 locations

**Location 1 — line ~400 (upcoming filter post-query):**

```typescript
// services/booking-service.ts:400
// BEFORE:
return new Date(row.startAt) > startAtFilter;
// AFTER:
return new Date(row.startAt).getTime() > startAtFilter.getTime();
```

**Location 2 — lines ~828-829 (cancel booking):**

```typescript
// services/booking-service.ts:828-829
// BEFORE:
const startAt = new Date(`${booking.date}T${booking.startTime}`);
if (Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
// AFTER:
const startAt = new Date(`${booking.date}T${booking.startTime}`);
const nowPht = TZDate.tz(TIME_ZONE);
if (Number.isNaN(startAt.getTime()) || startAt <= nowPht) {
```

**Location 3 — lines ~908-910 (check-in):**

```typescript
// services/booking-service.ts:908-910
// BEFORE:
const now = new Date();
const startAt = new Date(booking.startAt);
const endAt = new Date(booking.endAt);
// AFTER:
const nowPht = TZDate.tz(TIME_ZONE);
const startAt = new Date(booking.startAt);
const endAt = new Date(booking.endAt);
```

Then update line ~912 where `now < startAt` becomes `nowPht.getTime() < startAt.getTime()`, and similarly for `now >= endAt`.

- [ ] **Step 1: Verify TZDate import exists in `booking-service.ts`**

Check the import block at the top of `services/booking-service.ts`. If `TZDate` and `TIME_ZONE` are not imported, add them:

```typescript
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
```

- [ ] **Step 2: Apply all 3 location fixes**

Apply the changes described above.

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add services/booking-service.ts
git commit -m "fix(booking-service): use PHT now for upcoming/cancel/check-in comparisons"
```

---

## Task 5: Fix `services/customer-dashboard-service.ts`

**Files:**

- Modify: `services/customer-dashboard-service.ts:46`

**Interfaces:**

- Consumes: `user.id` (same)
- Produces: `getCustomerDashboardData` result (same)

- [ ] **Step 1: Read imports at top of `services/customer-dashboard-service.ts`**

Check if `TZDate` / `TIME_ZONE` are imported.

- [ ] **Step 2: Replace `new Date()` with PHT-aware now**

```typescript
// services/customer-dashboard-service.ts:46
// BEFORE:
findCustomerPendingReviewCourts(user.id, new Date()),
// AFTER:
findCustomerPendingReviewCourts(user.id, TZDate.tz(TIME_ZONE)),
```

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "fix(customer-dashboard): use PHT now for pending review filter"
```

---

## Task 6: Fix `app/(protected)/cashier/pos/_components/checkout-card.tsx`

**Files:**

- Modify: `app/(protected)/cashier/pos/_components/checkout-card.tsx:99-107`

**Interfaces:**

- Consumes: `date: string` (yyyy-MM-dd), `hasHours: boolean`
- Produces: `dateLabel: string` (same)

- [ ] **Step 1: Check imports at top of `checkout-card.tsx`**

Add `formatVenueDate` import if not present:

```typescript
import { formatVenueDate } from '@/utils/date-format';
```

- [ ] **Step 2: Replace `toLocaleDateString` with `formatVenueDate`**

```typescript
// checkout-card.tsx — dateLabel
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

`formatVenueDate` already uses `Intl.DateTimeFormat` pinned to PHT, so this fixes both the timezone and the locale consistency.

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add "app/(protected)/cashier/pos/_components/checkout-card.tsx"
git commit -m "fix(pos): use formatVenueDate in checkout-card"
```

---

## Task 7: Fix `app/(protected)/cashier/revenue/_lib/date-range.ts`

**Files:**

- Modify: `app/(protected)/cashier/revenue/_lib/date-range.ts`

**Interfaces:**

- Consumes: nothing (uses system clock)
- Produces: `venueToday(): Date`, `defaultFrom(): string`, `defaultTo(): string` (same signatures)

- [ ] **Step 1: Read the current file**

```typescript
// app/(protected)/cashier/revenue/_lib/date-range.ts
export function venueToday(): Date {
  const shifted = new Date(Date.now() + (8 * 60 + 0) * 60 * 1000);
  const ymd = shifted.toISOString().split('T')[0];
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}
```

- [ ] **Step 2: Replace with `TZDate.tz(TIME_ZONE)`**

```typescript
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

export function venueToday(): Date {
  // Returns a TZDate for "now" in PHT. Its getTime() is UTC milliseconds.
  return TZDate.tz(TIME_ZONE);
}
```

The rest of the file (`defaultFrom`, `defaultTo`) already calls `venueToday()` and does local-date arithmetic on the result, so no other changes needed.

- [ ] **Step 3: Verify TypeScript passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add "app/(protected)/cashier/revenue/_lib/date-range.ts"
git commit -m "refactor(revenue): use TZDate for PHT now in venueToday"
```

---

## Self-Review Checklist

- [ ] `past-end-time.ts`: Uses `TZDate.tz(TIME_ZONE).getTime()` for both sides of comparison ✓
- [ ] `cashier-filter.ts`: `TZDate.tz(TIME_ZONE)` used as `startAtFilter` ✓
- [ ] `booking-dto.ts`: `toRowStatus` compares against `TZDate.tz(TIME_ZONE)` ✓
- [ ] `booking-service.ts`: All 3 locations (upcoming filter, cancel, check-in) use PHT now ✓
- [ ] `customer-dashboard-service.ts`: `findCustomerPendingReviewCourts` receives `TZDate.tz(TIME_ZONE)` ✓
- [ ] `checkout-card.tsx`: `formatVenueDate` replaces `toLocaleDateString` with UTC timezone ✓
- [ ] `date-range.ts`: `venueToday` uses `TZDate.tz(TIME_ZONE)` instead of manual +8h offset ✓
- [ ] No `new Date()` calls remain in any modified file for business-logic comparisons ✓

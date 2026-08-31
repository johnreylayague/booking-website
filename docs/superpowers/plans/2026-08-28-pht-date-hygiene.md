# PHT Date Hygiene — Replace Bare `new Date()` with PHT-Aware Utilities

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace bare `new Date()` used for business logic with PHT-aware alternatives. Fix inconsistent display formatting too.

**Architecture:** Add a `nowPht(): Date` helper to `utils/date-format.ts`, then use it everywhere `new Date()` is used for "now" comparisons. Display formatting uses `formatVenueDate` for consistency.

**Tech Stack:** `@date-fns/tz`, `date-fns`, `constants/timezone.ts`, `utils/date-format.ts`, `utils/operating-hours-pht.ts`

---

## Verified Import Status Per File

| File                                                        | TZDate/TIME_ZONE imported? | Notes                                            |
| ----------------------------------------------------------- | -------------------------- | ------------------------------------------------ |
| `utils/date-format.ts`                                      | ✅ Yes                     | Already imports both                             |
| `data/booking-dto.ts`                                       | ✅ Yes                     | Already imports both                             |
| `utils/cashier-filter.ts`                                   | ❌ No                      | Only imports `BookingStatus`, `CashierRowStatus` |
| `services/booking-service.ts`                               | ❌ No                      | Imports `operating-hours-pht` only               |
| `services/customer-dashboard-service.ts`                    | ❌ No                      | Only imports from `booking-dto`                  |
| `app/(protected)/cashier/pos/_components/checkout-card.tsx` | ❌ No                      | No date utils imported                           |
| `app/(protected)/cashier/revenue/_lib/date-range.ts`        | ❌ No                      | Manual +8h offset                                |

---

## Task 1: Add `nowPht()` to `utils/date-format.ts`

**Files:**

- Modify: `utils/date-format.ts`

**Before:** No `nowPht()` helper exists.

**After:** Add this at the end of the file, after `isPhtTimeBefore` (around line 87):

```typescript
/** Current instant in PHT (Asia/Manila). Use for all "now" comparisons. */
export function nowPht(): Date {
  return TZDate.tz(TIME_ZONE);
}
```

- [ ] **Step 1: Edit `utils/date-format.ts` — add `nowPht()` at end of file**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add utils/date-format.ts
git commit -m "feat(date-format): add nowPht() helper for PHT-aware now"
```

---

## Task 2: Fix `past-end-time.ts`

**Files:**

- Modify: `app/(protected)/customer/bookings/_lib/past-end-time.ts`

**Note:** `b.date` and `b.endTime` are strings, so the left-hand `new Date(\`${b.date}T${b.endTime}\`)`is already correct — only the right-hand`new Date()` was wrong.

**Before:**

```typescript
import type { CustomerBookingDTO } from '@/data/booking-dto';

export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < new Date();
}
```

**After:**

```typescript
import { nowPht } from '@/utils/date-format';
import type { CustomerBookingDTO } from '@/data/booking-dto';

export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < nowPht();
}
```

- [ ] **Step 1: Edit `past-end-time.ts` — replace import and body**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/customer/bookings/_lib/past-end-time.ts"
git commit -m "fix(customer): use nowPht() in pastEndTime"
```

---

## Task 3: Fix `utils/cashier-filter.ts`

**Files:**

- Modify: `utils/cashier-filter.ts`

**Before (lines 1-22):**

```typescript
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierRowStatus } from '@/types/booking';

export function translateCashierStatusFilter(
  status: CashierRowStatus | 'all'
): {
  statuses: BookingStatus[];
  startAtFilter: Date | null;
} {
  if (status === 'all') {
    return { statuses: [], startAtFilter: null };
  }
  if (status === 'upcoming') {
    return { statuses: [BookingStatus.CONFIRMED], startAtFilter: new Date() };
  }
  return { statuses: [status as BookingStatus], startAtFilter: null };
}
```

**After (only the changes):**

```diff
+ import { nowPht } from '@/utils/date-format';

  if (status === 'upcoming') {
-   return { statuses: [BookingStatus.CONFIRMED], startAtFilter: new Date() };
+   return { statuses: [BookingStatus.CONFIRMED], startAtFilter: nowPht() };
  }
```

- [ ] **Step 1: Edit `cashier-filter.ts` — add import, replace `new Date()`**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add utils/cashier-filter.ts
git commit -m "fix(cashier): use nowPht() in upcoming filter"
```

---

## Task 4: Fix `data/booking-dto.ts` — `toRowStatus`

**Files:**

- Modify: `data/booking-dto.ts` — import block and `toRowStatus` function (~line 720)

**Before (imports ~lines 8-12 and function ~lines 720-728):**

```typescript
import { formatYmdPht } from '@/utils/date-format';
// ...
export function toRowStatus(
  status: BookingStatus,
  startAt: Date
): CashierRowStatus {
  if (status === BookingStatus.CONFIRMED && startAt > new Date()) {
    return 'upcoming';
  }
  return status as CashierRowStatus;
}
```

**After (only the changes):**

```diff
- import { formatYmdPht } from '@/utils/date-format';
+ import { formatYmdPht, nowPht } from '@/utils/date-format';

// ...
  if (status === BookingStatus.CONFIRMED && startAt > new Date()) {
+   if (status === BookingStatus.CONFIRMED && startAt > nowPht()) {
```

- [ ] **Step 1: Edit `booking-dto.ts` — update import, replace `new Date()` in `toRowStatus`**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add data/booking-dto.ts
git commit -m "fix(booking-dto): use nowPht() in toRowStatus"
```

---

## Task 5: Fix `services/booking-service.ts` (4 locations)

**Files:**

- Modify: `services/booking-service.ts` — imports, 3 functions

### Change 1 — Add imports

**Before (around lines 8-9):**

```typescript
import { todayYmdPht } from '@/utils/date-format';
```

**After:**

```diff
+ import { TZDate } from '@date-fns/tz';
+ import { TIME_ZONE } from '@/constants/timezone';
  import { todayYmdPht, nowPht } from '@/utils/date-format';
```

### Change 2 — `getCashierBookingsPage` (~line 400)

**Before:**

```typescript
return new Date(row.startAt) > startAtFilter;
```

**After:**

```typescript
return new Date(row.startAt).getTime() > startAtFilter.getTime();
```

`startAtFilter` is now a `TZDate` (from Task 3), so `.getTime()` is needed for comparison.

### Change 3 — `cancelBookingForUser` (~lines 828-829)

**Before:**

```typescript
const startAt = new Date(`${booking.date}T${booking.startTime}`);
if (Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
```

**After:**

```typescript
const startAt = new Date(`${booking.date}T${booking.startTime}`);
if (Number.isNaN(startAt.getTime()) || startAt <= nowPht()) {
```

### Change 4 — `checkInBooking` (~lines 908-912)

**Before:**

```typescript
const now = new Date();
const startAt = new Date(booking.startAt);
const endAt = new Date(booking.endAt);

if (now < startAt) {
```

**After:**

```typescript
const now = nowPht();
const startAt = new Date(booking.startAt);
const endAt = new Date(booking.endAt);

if (now < startAt) {
```

- [ ] **Step 1: Edit `booking-service.ts` — add imports**

- [ ] **Step 2: Edit `booking-service.ts` — fix `getCashierBookingsPage` comparison**

- [ ] **Step 3: Edit `booking-service.ts` — fix `cancelBookingForUser`**

- [ ] **Step 4: Edit `booking-service.ts` — fix `checkInBooking`**

- [ ] **Step 5: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 6: Commit**

```bash
git add services/booking-service.ts
git commit -m "fix(booking-service): use nowPht() for cancel/check-in/upcoming comparisons"
```

---

## Task 6: Fix `services/customer-dashboard-service.ts`

**Files:**

- Modify: `services/customer-dashboard-service.ts` — imports and line 46

**Before (imports ~lines 1-10, usage ~line 46):**

```typescript
// Only has these imports (no date utils):
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
} from '@/data/booking-dto';
import type { NextBookingData } from '@/types/booking';
import { ActionResult } from '@/utils/action-result';
// ...
// line 46:
findCustomerPendingReviewCourts(user.id, new Date()),
```

**After:**

```diff
+ import { TZDate } from '@date-fns/tz';
+ import { TIME_ZONE } from '@/constants/timezone';

  // line 46:
- findCustomerPendingReviewCourts(user.id, new Date()),
+ findCustomerPendingReviewCourts(user.id, TZDate.tz(TIME_ZONE)),
```

- [ ] **Step 1: Edit `customer-dashboard-service.ts` — add imports, replace `new Date()`**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add services/customer-dashboard-service.ts
git commit -m "fix(customer-dashboard): use TZDate for pending review filter"
```

---

## Task 7: Fix `checkout-card.tsx` display formatting

**Files:**

- Modify: `app/(protected)/cashier/pos/_components/checkout-card.tsx` — imports and lines 99-107

**Before:**

```typescript
// (no date imports)
// ...
const dateLabel = hasHours
  ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  : '—';
```

**After:**

```diff
+ import { formatVenueDate } from '@/utils/date-format';

  const dateLabel = hasHours
-   ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
-       weekday: 'short',
-       month: 'short',
-       day: 'numeric',
-       year: 'numeric',
-       timeZone: 'UTC',
-     })
+   ? formatVenueDate(new Date(`${date}T00:00:00Z`))
    : '—';
```

- [ ] **Step 1: Edit `checkout-card.tsx` — add import, replace `toLocaleDateString`**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/cashier/pos/_components/checkout-card.tsx"
git commit -m "fix(pos): use formatVenueDate in checkout-card"
```

---

## Task 8: Fix `date-range.ts` manual offset

**Files:**

- Modify: `app/(protected)/cashier/revenue/_lib/date-range.ts`

**Before:**

```typescript
// (no imports at top of file)
export function venueToday(): Date {
  const shifted = new Date(Date.now() + (8 * 60 + 0) * 60 * 1000);
  const ymd = shifted.toISOString().split('T')[0];
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}
```

**After:**

```diff
+ import { TZDate } from '@date-fns/tz';
+ import { TIME_ZONE } from '@/constants/timezone';

  export function venueToday(): Date {
-   const shifted = new Date(Date.now() + (8 * 60 + 0) * 60 * 1000);
-   const ymd = shifted.toISOString().split('T')[0];
-   const [y, m, d] = ymd.split('-').map(Number);
-   return new Date(y, m - 1, d);
+   return TZDate.tz(TIME_ZONE);
  }
```

`defaultFrom()` and `defaultTo()` already call `venueToday()` — no other changes needed.

- [ ] **Step 1: Edit `date-range.ts` — add imports, replace `venueToday()` body**

- [ ] **Step 2: Verify TypeScript passes**

Run: `npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/cashier/revenue/_lib/date-range.ts"
git commit -m "refactor(revenue): use TZDate for venueToday instead of manual +8h offset"
```

---

## Self-Review Checklist

- [ ] Task 1: `nowPht()` added to `utils/date-format.ts` ✓
- [ ] Task 2: `past-end-time.ts` — left side already correct; right side uses `nowPht()` ✓
- [ ] Task 3: `cashier-filter.ts` — `new Date()` → `nowPht()` ✓
- [ ] Task 4: `booking-dto.ts` — `new Date()` → `nowPht()` ✓
- [ ] Task 5: `booking-service.ts` — imports added, all 3 functions fixed ✓
- [ ] Task 6: `customer-dashboard-service.ts` — imports added, `new Date()` → `TZDate.tz(TIME_ZONE)` ✓
- [ ] Task 7: `checkout-card.tsx` — `toLocaleDateString('UTC')` → `formatVenueDate` ✓
- [ ] Task 8: `date-range.ts` — manual +8h → `TZDate.tz(TIME_ZONE)` ✓
- [ ] All files pass `tsc --noEmit` ✓
- [ ] No bare `new Date()` for business-logic "now" comparisons remain in modified files ✓

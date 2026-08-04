# Customer Bookings Status Filter — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a status-filtered variant of `findCustomerBookings` and remove the `mapStatusToUI` helper in favor of `.toLowerCase()`.

**Architecture:** New Prisma query function in `data/booking-dto.ts` + remove `mapStatusToUI` from `dto-helpers.ts`, updating all call sites.

**Tech Stack:** TypeScript, Prisma, Next.js

## Files Modified

| File | Change |
|------|--------|
| `data/booking-dto.ts` | Add `findCustomerBookingsByStatus`; update `findRecentBookings` and `findAdminBookings`; remove `mapStatusToUI` import |
| `data/dto-helpers.ts` | Remove `mapStatusToUI` function |
| `app/(protected)/customer/bookings/_components/booking-card.tsx` | Replace `mapStatusToUI` call with `.toLowerCase()`; remove import |

---

## Task 1: Remove `mapStatusToUI` from `dto-helpers.ts`

**Files:**
- Modify: `data/dto-helpers.ts` (delete lines 51–64)

- [ ] **Step 1: Remove `mapStatusToUI` function**

Delete the entire `mapStatusToUI` function block from `data/dto-helpers.ts`:

```ts
// DELETE this block (lines 51–64):
export function mapStatusToUI(status: BookingStatus): AdminBookingDTO['status'] {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return 'upcoming';
    case BookingStatus.COMPLETED:
      return 'completed';
    case BookingStatus.CANCELLED:
      return 'cancelled';
    case BookingStatus.REFUNDED:
      return 'refunded';
    default:
      return 'upcoming';
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add data/dto-helpers.ts && git commit -m "refactor(dto-helpers): remove mapStatusToUI"
```

---

## Task 2: Update `booking-dto.ts` — add `findCustomerBookingsByStatus` and remove `mapStatusToUI` import

**Files:**
- Modify: `data/booking-dto.ts`

**Interfaces:**
- Produces: `findCustomerBookingsByStatus(userId: string, statuses: BookingStatus[]): Promise<CustomerBookingDTO[]>`

- [ ] **Step 1: Remove `mapStatusToUI` from import list**

```ts
// Before (line 5–9):
import {
  formatDate,
  formatTime,
  mapStatusToUI,
} from './dto-helpers';

// After:
import {
  formatDate,
  formatTime,
} from './dto-helpers';
```

- [ ] **Step 2: Add `findCustomerBookingsByStatus` function**

Add after `findCustomerBookings` (after line 266):

```ts
/**
 * Customer bookings list filtered by status — returns bookings for a given user
 * where status matches one of the provided values.
 */
export async function findCustomerBookingsByStatus(
  userId: string,
  statuses: BookingStatus[]
): Promise<CustomerBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    where: { userId, status: { in: statuses } },
    orderBy: { date: 'desc' },
    include: { court: { select: { uuid: true, name: true, location: true } } },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtUuid: b.court.uuid,
    courtName: b.court.name,
    venue: b.court.location,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    status: b.status,
    createdAt: b.createdAt.toISOString(),
  }));
}
```

- [ ] **Step 3: Update `findRecentBookings` — replace `mapStatusToUI` call**

Line 86: change `status: mapStatusToUI(b.status),` to `status: b.status.toString().toLowerCase(),`

```ts
// Before:
status: mapStatusToUI(b.status),

// After:
status: b.status.toString().toLowerCase(),
```

- [ ] **Step 4: Update `findAdminBookings` — replace `mapStatusToUI` call**

Line 122: change `status: mapStatusToUI(b.status),` to `status: b.status.toString().toLowerCase(),`

```ts
// Before:
status: mapStatusToUI(b.status),

// After:
status: b.status.toString().toLowerCase(),
```

- [ ] **Step 5: Commit**

```bash
git add data/booking-dto.ts && git commit -m "feat(booking-dto): add findCustomerBookingsByStatus and use .toLowerCase() for status"
```

---

## Task 3: Update `booking-card.tsx` — replace `mapStatusToUI`

**Files:**
- Modify: `app/(protected)/customer/bookings/_components/booking-card.tsx`

- [ ] **Step 1: Remove `mapStatusToUI` from import**

```ts
// Before (line 5):
import { mapStatusToUI } from '@/data/dto-helpers';

// After: remove this line entirely
```

- [ ] **Step 2: Replace usage on line 38**

```tsx
// Before:
{mapStatusToUI(booking.status)}

// After:
{booking.status.toString().toLowerCase()}
```

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/customer/bookings/_components/booking-card.tsx" && git commit -m "refactor(booking-card): use .toLowerCase() instead of mapStatusToUI"
```

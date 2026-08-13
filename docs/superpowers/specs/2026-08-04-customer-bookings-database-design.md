# Customer Bookings — Database Migration Design

**Date:** 2026-08-04
**Status:** Approved
**Branch:** `20-auth-add-user-type-admincustomer-role-worktree-customer-bookings`

---

## Goal

Replace the hardcoded `mockBookings` array in `app/(protected)/customer/bookings/page.tsx` with a live Prisma database query, following the existing `data/` / `services/` / `actions/` backend layout and the code-format rules in `docs/notes/code-format.md`.

---

## 1. New Type: `CustomerBookingDTO`

**File:** `data/dto-types.ts`

```ts
export interface CustomerBookingDTO {
  id: string;
  referenceNumber: string;
  courtId: number;          // Int — used for href link
  courtName: string;        // from court.name (included in query)
  venue: string;            // from court.location
  date: string;             // yyyy-MM-dd via formatDate()
  startTime: string;        // HH:mm via formatTime()
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatusDTO; // 'upcoming' | 'completed' | 'cancelled' | 'refunded'
  createdAt: string;        // ISO string
}
```

`BookingStatusDTO` is already defined in `lib/dto/booking.ts`.

---

## 2. New Query: `findCustomerBookings`

**File:** `data/booking-dto.ts`

Pure Prisma query. Explicit return type + inline mapping (rules 6, 7, 8). Status mapped via `mapStatusToUI` (already exists in `data/dto-helpers.ts`).

```ts
export async function findCustomerBookings(
  userId: string
): Promise<CustomerBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    include: { court: { select: { name: true, location: true } } },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtId: b.courtId,
    courtName: b.court.name,
    venue: b.court.location,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    status: mapStatusToUI(b.status),
    createdAt: b.createdAt.toISOString(),
  }));
}
```

**Status mapping (via `mapStatusToUI`):**
- `CONFIRMED` → `'upcoming'`
- `COMPLETED` → `'completed'`
- `CANCELLED` → `'cancelled'`
- `REFUNDED` → `'refunded'`

This matches the current tab grouping: `upcoming` / `completed` / `cancelled|refunded`.

---

## 3. New Service: `getCustomerBookings`

**File:** `services/booking-service.ts`

Session check (no `requirePermission` — customers only see their own bookings). Delegates to `findCustomerBookings`.

```ts
export async function getCustomerBookings(): Promise<CustomerBookingDTO[]> {
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }
  return findCustomerBookings(user.id);
}
```

---

## 4. Refactored Page: `app/(protected)/customer/bookings/page.tsx`

**Changes:**
- Remove: `import { bookings as mockBookings } from '@/lib/mock-data'`
- Remove: `EMPTY_COURT` constant
- Remove: `BookingCard` component (extracted — see section 5)
- Remove: hardcoded `const userId = 'u1'` and `mockBookings` filter logic
- Import `getCustomerBookings` from `@/services/booking-service`
- Page becomes `async function BookingsPage()` — calls `await getCustomerBookings()`
- Filter bookings by `status` string field for each tab
- No `BookingCardServer` needed — `BookingCard` receives `CustomerBookingDTO` directly

```tsx
export default async function BookingsPage() {
  const allBookings = await getCustomerBookings();

  const upcoming = allBookings.filter((b) => b.status === 'upcoming');
  const completed = allBookings.filter((b) => b.status === 'completed');
  const cancelled = allBookings.filter(
    (b) => b.status === 'cancelled' || b.status === 'refunded'
  );
  // ...
}
```

---

## 5. Simplified `BookingCard` Component

**File:** `app/(protected)/customer/bookings/_components/booking-card.tsx`

`BookingCard` is extracted from `page.tsx` to this file (rule 3). It receives `CustomerBookingDTO` directly — `courtName` and `venue` come from the DTO query, so no second court lookup is needed.

**Updated prop:**
```tsx
interface BookingCardProps {
  booking: CustomerBookingDTO;
}
```

`BookingCardServer` in `_components/booking-card-server.tsx` can be deleted since the card is no longer a server component requiring a separate court lookup.

**File to delete:** `app/(protected)/customer/bookings/_components/booking-card-server.tsx`

---

## Data Flow

```
[Page — async Server Component]
  └─ getCustomerBookings()         ← services/booking-service.ts
       └─ getSessionUserDTO()      ← data/auth.ts (session check)
       └─ findCustomerBookings()    ← data/booking-dto.ts (Prisma query)
```

---

## Constants

No new constants expected. Status tab grouping is done via string comparison in the page. If a `BOOKING_STATUS` constant object is desired later, it can be added to `lib/constants/` — out of scope for this change.

---

## Out of Scope

- `BookingCardServer` deletion (can be done as a follow-up; page works without it)
- Any changes to the admin bookings page
- Any changes to the `mock-data.ts` file

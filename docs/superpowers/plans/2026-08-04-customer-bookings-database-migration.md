# Customer Bookings — Database Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hardcoded `mockBookings` array in the customer bookings page with a live Prisma database query, using the existing `data/` → `services/` → `page` backend layout.

**Architecture:** A new `CustomerBookingDTO` type lives in `data/dto-types.ts`; `findCustomerBookings` in `data/booking-dto.ts` performs the Prisma query with explicit return type and inline mapping; `getCustomerBookings` in `services/booking-service.ts` adds session auth; the page becomes async and filters by the DTO's `status` string field.

**Tech Stack:** Next.js (App Router, async Server Components), Prisma ORM, `better-auth` session, TypeScript.

## Global Constraints

- Follow `docs/notes/code-format.md` rules 1–10 at all times
- Use explicit `return` in all `.map()`/.filter()` callbacks rendering JSX
- Do not add new layers beyond `data/` / `services/` / `actions/`
- DTO interfaces go in `data/dto-types.ts`, not inside DTO files (rule 6)
- Server-side code only in `data/` and `services/` (`'server-only'` enforced)

---

## File Map

| Action | File |
|--------|------|
| Modify | `data/dto-types.ts` |
| Modify | `data/booking-dto.ts` |
| Modify | `services/booking-service.ts` |
| Modify | `app/(protected)/customer/bookings/page.tsx` |
| Create | `app/(protected)/customer/bookings/_components/booking-card.tsx` |
| Delete | `app/(protected)/customer/bookings/_components/booking-card-server.tsx` |

---

## Task 1: Add `CustomerBookingDTO` to `data/dto-types.ts`

**File:** `data/dto-types.ts`

**Changes:** Add the interface below. `status` is typed as `BookingStatus` (the Prisma enum from `@/prisma/generated/prisma/enums`) — not `BookingStatusDTO` — so the page can filter directly against `BookingStatus.CONFIRMED` etc. without any mapping.

```ts
// Add to existing top-level imports in data/dto-types.ts
import type { BookingStatus } from '@/prisma/generated/prisma/enums';

export interface CustomerBookingDTO {
  id: string;
  referenceNumber: string;
  courtUuid: string;       // UUID string — used for href link to /courts/[uuid]
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatus;
  createdAt: string;
}
```

---

## Task 2: Add `findCustomerBookings` to `data/booking-dto.ts`

**File:** `data/booking-dto.ts`

**Imports needed:** `CustomerBookingDTO` from `./dto-types` (already at top, just reference it in the return type).

**Code to add at end of file, before any export that is not related:**

```ts
/**
 * Customer bookings list — returns all bookings for a given user, mapped to
 * `CustomerBookingDTO`. Status is returned as the raw Prisma `BookingStatus` enum value.
 */
export async function findCustomerBookings(
  userId: string
): Promise<CustomerBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    where: { userId },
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

---

## Task 3: Update `requirePermission` to return `SessionUserDTO`

**File:** `services/permission-service.ts`

**Change:** `requirePermission` currently returns `Promise<void>`. Update it to return `Promise<SessionUserDTO>` so callers get the authenticated user directly without a separate `getSessionUserDTO()` call.

```ts
// Before
export async function requirePermission(key: PermissionString): Promise<void> {

// After
export async function requirePermission(key: PermissionString): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
  }
  return session;  // ← add this return
}
```

Add the return type `SessionUserDTO` import if not already present from `@/data/auth`.

---

## Task 4: Add `getCustomerBookings` to `services/booking-service.ts`

**File:** `services/booking-service.ts`

**Import needed:** `CustomerBookingDTO` from `@/data/dto-types`.

**Code to add near the read-use-cases section (after `getBookingForView`):**

```ts
/** Customer views their own bookings list. Requires bookings.view permission. */
export async function getCustomerBookings(): Promise<CustomerBookingDTO[]> {
  const user = await requirePermission(BOOKING_KEYS.view);
  return findCustomerBookings(user.id);
}
```

Also add `findCustomerBookings` to the existing import from `@/data/booking-dto` near line 17.

---

## Task 5: Extract `BookingCard` to `_components/booking-card.tsx`

**File to create:** `app/(protected)/customer/bookings/_components/booking-card.tsx`

**What to extract:** The `BookingCard` function currently in `page.tsx` lines 38–98. Move it with these changes:

`EMPTY_COURT` constant (lines 12–36) is deleted — it was only used as a fallback when `court` was undefined, which no longer applies.

**New imports:**
```tsx
import type { CustomerBookingDTO } from '@/data/dto-types';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { mapStatusToUI } from '@/data/dto-helpers';

interface BookingCardProps {
  booking: CustomerBookingDTO;
}
```

**Prop changes:** Replace all `court.name` with `booking.courtName` and `court.venue` with `booking.venue`. Remove the `court` prop entirely.

**Link fix:** Change `href={/courts/${booking.courtId}}` to `href={/courts/${booking.courtUuid}}`.

**Badge variant update:** The badge `switch` currently compares against string literals (`booking.status === 'upcoming'`). Update to use `BookingStatus` enum:
- `'upcoming'` → `BookingStatus.CONFIRMED`
- `'completed'` → `BookingStatus.COMPLETED`
- `'cancelled'` → `BookingStatus.CANCELLED`

The badge label should display `mapStatusToUI(booking.status)` instead of `booking.status` directly so it shows a human-readable string (e.g. "CONFIRMED" → "upcoming").

---

## Task 6: Rewrite `app/(protected)/customer/bookings/page.tsx`

**File:** `app/(protected)/customer/bookings/page.tsx`

**Remove:**
- `import { bookings as mockBookings } from '@/lib/mock-data'`
- `import { Booking, Court, SportType } from '@/lib/types'`
- `import { BookingCardServer } from './_components/booking-card-server'` (deleted in Task 6 — do not import)
- `EMPTY_COURT` constant (lines 12–36)
- `BookingCard` function (lines 38–98)
- `const userId = 'u1'` (line 103)
- `const userBookings = bookings.filter(...)` (line 104)
- All three `const ... = userBookings.filter(...)` lines (106–112)

**Add:**
```tsx
import { getCustomerBookings } from '@/services/booking-service';
import type { CustomerBookingDTO } from '@/data/dto-types';
import { BookingCard } from './_components/booking-card';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
```

**Page function change:**
```tsx
export default async function BookingsPage() {
  const allBookings = await getCustomerBookings();

  const upcoming = allBookings.filter((b) => {
    return b.status === BookingStatus.CONFIRMED;
  });
  const completed = allBookings.filter((b) => {
    return b.status === BookingStatus.COMPLETED;
  });
  const cancelled = allBookings.filter((b) => {
    return b.status === BookingStatus.CANCELLED || b.status === BookingStatus.REFUNDED;
  });
```

**BookingCard render change:** Replace `<BookingCardServer key={booking.id} booking={booking} />` with `<BookingCard key={booking.id} booking={booking} />`.

---

## Task 7: Delete `booking-card-server.tsx`

**File to delete:** `app/(protected)/customer/bookings/_components/booking-card-server.tsx`

After Task 5, this file is no longer imported anywhere. Delete it to avoid stale code.

---

## Task 8: Verify — Check Next.js Errors

After all changes, run the Next.js dev server MCP check:
- Use `mcp__next-devtools__nextjs_index` to list available tools
- Use `mcp__next-devtools__nextjs_call` with port `3001` to check for compilation/runtime errors on the customer bookings route

Manual test: load `http://localhost:3001/customer/bookings` and confirm:
1. Page loads without crash
2. Correct bookings appear under each tab (upcoming / past / cancelled)
3. No console errors

---

## Task 9: Commit

Commit each completed task separately (or all together after Task 7 passes):

```bash
git add data/dto-types.ts data/booking-dto.ts services/booking-service.ts
git commit -m "feat(customer-bookings): add DTO, query, and service for customer bookings list

- Add CustomerBookingDTO to data/dto-types.ts
- Add findCustomerBookings query to data/booking-dto.ts
- Add getCustomerBookings service with session check
- CustomerBookingDTO.status is BookingStatus enum; page filters directly with BookingStatus.CONFIRMED etc.

Co-Authored-By: Claude <noreply@anthropic.com>"

git add app/\(protected\)/customer/bookings/page.tsx
git commit -m "refactor(customer-bookings): replace mock data with database query

- Remove mockBookings import and hardcoded userId
- Page is now async, calls getCustomerBookings()
- Filter by status string for upcoming/completed/cancelled tabs

Co-Authored-By: Claude <noreply@anthropic.com>"

git add app/\(protected\)/customer/bookings/_components/booking-card.tsx
git commit -m "feat(customer-bookings): extract BookingCard to _components with CustomerBookingDTO

Co-Authored-By: Claude <noreply@anthropic.com>"

git rm app/\(protected\)/customer/bookings/_components/booking-card-server.tsx
git commit -m "refactor(customer-bookings): remove stale BookingCardServer (no longer needed)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

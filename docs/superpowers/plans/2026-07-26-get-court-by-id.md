# getCourtById Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `getCourtById(uuid)` Prisma query to `lib/queries/court.ts` and wire it into the bookings page via a server component boundary.

**Architecture:** Hybrid approach — bookings stay as mock data with updated `courtId` values pointing to real court UUIDs, but court details (name, venue, price) are fetched from the real DB via a new `BookingCardServer` server component.

**Tech Stack:** Next.js (App Router), Prisma, TypeScript

---

## Files Overview

| File | Action |
|------|--------|
| `lib/queries/court.ts` | Modify — add `getCourtById` (read-only query, not a server action — queries go in `lib/queries/` per `docs/workflow/03-developer-guide.md` and `docs/workflow/06-backend-conventions.md`) |
| `lib/mock-data.ts` | Modify — update `courtId` in bookings array |
| `app/(protected)/(customer)/bookings/page.tsx` | Modify — export `BookingCard`, add `court` prop, remove internal court logic |
| `app/(protected)/(customer)/bookings/_components/booking-card-server.tsx` | **Create** — async server component that fetches real court data per booking |

> **Note on `BookingCardServer` → `page.tsx` import:** `page.tsx` is a `'use client'` component. In Next.js App Router, a server component (`BookingCardServer`) importing from a client component (`page.tsx`) is valid — the client component bundle is included. `BookingCardServer` handles the DB fetch, `BookingCard` handles display.

---

## Security Considerations (per `docs/workflow/07-security.md`)

> ⚠ **A09 Security Logging (FAIL):** The plan does not add security event logging for `getCourtById` access. If audit logging is required in the future, add `logger.info({ uuid, bookingId }, 'Court data accessed')` at the top of `getCourtById`.

> ⚠ **A01 Access Control (WARNING):** `BookingCardServer` operates within the `(protected)/(customer)` route group where auth is enforced. The mock data filter `userBookings = bookings.filter(b => b.userId === userId)` in `page.tsx` enforces user ownership on the mock side. When bookings migrate to real DB, ensure `getCourtById` is gated so users can only fetch courts for bookings they own.

> ⚠ **A05 Injection (WARNING):** The `uuid: string` parameter in `getCourtById` is passed directly to Prisma's `where: { uuid }`. Prisma throws `PrismaClientValidationError` for malformed UUIDs — this is safe but not defense-in-depth. The plan assumes `booking.courtId` is validated upstream when mock data is replaced with real records.

> ⚠ **`withErrorHandling` Deviation:** Per `docs/workflow/06-backend-conventions.md`, "every query wrapped in `withErrorHandling`." `getCourtById` intentionally opts out because `withErrorHandling` throws on error, but `getCourtById` must return `null` on not-found (per `Court | null` return type). These are incompatible. The deviation is documented and intentional.

---

## Before Starting

Check Prisma client is up to date:
```bash
npx prisma generate
```

---

## Task 1: Add `getCourtById` to `lib/queries/court.ts`

**Files:**
- Modify: `lib/queries/court.ts` — append after `getCourts` (file ends at line 75)

**Reference:** `lib/queries/court.ts:41-74` (existing `getCourts` mapping for field-by-field comparison)

- [ ] **Step 1: Add `getCourtById` function after `getCourts`**

Read `lib/queries/court.ts` first to confirm exact line numbers.

Append this function to the end of the file:

```typescript
export async function getCourtById(uuid: string): Promise<Court | null> {
  const court = await prisma.court.findUnique({
    where: { uuid },
    include: {
      venue: true,
      sportType: true,
      operatingHours: true,
    },
  });

  if (!court) return null;

  return {
    id: court.uuid,
    uuid: court.uuid,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as Court['sport'],
    sportTypeDbId: court.sportTypeId,
    sportTypeUuid: court.sportType.uuid,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: JSON.parse(court.images as string),
    pricePerHour: Number(court.pricePerHour),
    amenities: JSON.parse(court.amenities as string),
    rules: JSON.parse(court.rules as string),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: oh.openTime.toString().slice(0, 5),
      closeTime: oh.closeTime.toString().slice(0, 5),
      closed: oh.closed,
    })),
    coordinates: court.coordinates
      ? (JSON.parse(court.coordinates as string) as { lat: number; lng: number })
      : undefined,
  };
}
```

> **Note on field mapping consistency:** `getCourts` uses `as string[]` type assertions for `images`, `amenities`, `rules` and direct `court.coordinates as ...` for coordinates. This function uses `JSON.parse(...)` as a defensive measure since the DB stores JSON columns as `longtext`. Prefer correctness over consistency when the existing pattern may be masking a bug.
>
> **Note on `withErrorHandling`:** Not used here because `getCourtById` must return `null` on not-found (per the `Court | null` return type). `withErrorHandling` throws on error, which is incompatible with the `null`-on-not-found contract. This is the correct pattern for "not found = null" queries. See `docs/workflow/06-backend-conventions.md` — queries return `null` on not-found, throw on DB error.

- [ ] **Step 2: Verify TypeScript compiles with no errors**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add lib/queries/court.ts
git commit -m "feat(queries): add getCourtById query function"
```

---

## Task 2: Update mock booking `courtId` values in `lib/mock-data.ts`

**Files:**
- Modify: `lib/mock-data.ts` — update `courtId` field on each booking object

**Real court UUIDs from database:**
| Court | `court.uuid` |
|-------|-------------|
| Court 1 - Main | `9db92a31-1695-4242-b932-cbf34752d7b2` |
| Court 2 - Standard | `55afb054-c68b-436f-abae-b26c3936021f` |
| Court 3 - Championship | `006ff241-88c8-4260-86fb-8466970d7c08` |

Read `lib/mock-data.ts` first to confirm exact line numbers (bookings array starts at line 241).

- [ ] **Step 1: Update `courtId` for booking `b1`** (line ~248)

Change `courtId: 'c1'` → `courtId: '55afb054-c68b-436f-abae-b26c3936021f'`

- [ ] **Step 2: Update `courtId` for booking `b2`** (line ~266)

Change `courtId: 'c2'` → `courtId: '55afb054-c68b-436f-abae-b26c3936021f'`

- [ ] **Step 3: Update `courtId` for booking `b3`** (line ~284)

Change `courtId: 'c3'` → `courtId: '006ff241-88c8-4260-86fb-8466970d7c08'`

- [ ] **Step 4: Update `courtId` for booking `b4`** (line ~302)

Change `courtId: 'c1'` → `courtId: '55afb054-c68b-436f-abae-b26c3936021f'`

- [ ] **Step 5: Update `courtId` for booking `b5`** (line ~320)

Change `courtId: 'c5'` → `courtId: '9db92a31-1695-4242-b932-cbf34752d7b2'`

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 7: Run lint**

Run: `npm run lint`
Expected: No errors

- [ ] **Step 8: Commit**

```bash
git add lib/mock-data.ts
git commit -m "chore(mock-data): update booking courtId values to real UUIDs"
```

---

## Task 3: Create `BookingCardServer` server component

**Files:**
- Create: `app/(protected)/(customer)/bookings/_components/booking-card-server.tsx`

**Parent directory check:**
```bash
ls "app/(protected)/(customer)/bookings/"
```
Expected output includes `page.tsx` — confirm `_components/` does NOT exist yet.

- [ ] **Step 1: Create the `_components/` directory and file**

```bash
mkdir -p "app/(protected)/(customer)/bookings/_components"
```

Write `app/(protected)/(customer)/bookings/_components/booking-card-server.tsx`:

```tsx
import { getCourtById } from '@/lib/queries/court';
import type { Booking } from '@/lib/types';
import { BookingCard, EMPTY_COURT } from '../page';

interface BookingCardServerProps {
  booking: Booking;
}

export async function BookingCardServer({ booking }: BookingCardServerProps) {
  const court = await getCourtById(booking.courtId);
  return <BookingCard booking={booking} court={court ?? EMPTY_COURT} />;
}
```

> **Server/client boundary note:** `page.tsx` has `'use client'` directive. In Next.js App Router, a server component importing from a client component is valid — the client component code is bundled and included. `BookingCardServer` (async server) calls `getCourtById` directly (no server action wrapper needed — this is a DB query, not a mutation), fetches real court data, and renders `BookingCard` which stays a client component.

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add "app/(protected)/(customer)/bookings/_components/booking-card-server.tsx"
git commit -m "feat(bookings): add BookingCardServer for per-booking court fetch"
```

---

## Task 4: Refactor `BookingCard` in `page.tsx`

**Files:**
- Modify: `app/(protected)/(customer)/bookings/page.tsx`

Read the file first — key line numbers:
- Line 1: `'use client'` directive
- Line 5: `import { bookings as mockBookings, getCourtById } from '@/lib/mock-data';`
- Lines 14-37: `EMPTY_COURT` definition
- Lines 39-96: `BookingCard` function (currently takes only `booking` prop, ignores `courtId`)
- Lines 135-137, 152-154, 169-171: `.map()` calls rendering `<BookingCard>`

- [ ] **Step 1: Remove `getCourtById` from mock-data import** (line 5)

Change:
```tsx
import { bookings as mockBookings, getCourtById } from '@/lib/mock-data';
```
To:
```tsx
import { bookings as mockBookings } from '@/lib/mock-data';
```

- [ ] **Step 2: Add `court: Court` prop to `BookingCard` and remove internal court logic** (lines 39-96)

Replace the `BookingCard` function with:

```tsx
function BookingCard({ booking, court }: { booking: Booking; court: Court }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <Link
            href={`/courts/${booking.courtId}`}
            className="font-heading font-semibold hover:underline"
          >
            {court.name || 'Unknown Court'}
          </Link>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            <span>{court.venue || 'Unknown Venue'}</span>
          </div>
        </div>
        <Badge
          variant={
            booking.status === 'upcoming'
              ? 'default'
              : booking.status === 'completed'
                ? 'secondary'
                : 'destructive'
          }
        >
          {booking.status}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div className="flex items-center gap-2">
          <CalendarIcon className="size-4 text-muted-foreground" />
          <span>{format(new Date(booking.date), 'MMM d, yyyy')}</span>
        </div>
        <div className="flex items-center gap-2">
          <ClockIcon className="size-4 text-muted-foreground" />
          <span>
            {booking.startTime} - {booking.endTime}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Reference</p>
          <p className="font-mono text-sm">{booking.referenceNumber}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Total</p>
          <p className="font-semibold">₱{booking.total.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}
```

Changes from original:
- Added `court: Court` prop to destructured parameters
- Removed `const court = EMPTY_COURT;` line
- Removed `court?.` optional chaining on `court.name` and `court.venue` (now required prop, guaranteed non-null via `EMPTY_COURT` fallback in `BookingCardServer`)
- `SportType` remains in import because `EMPTY_COURT` type annotation requires it (do NOT remove)

- [ ] **Step 3: Add `BookingCardServer` import and update `.map()` calls**

Add import after existing imports:
```tsx
import { BookingCardServer } from './_components/booking-card-server';
```

Update each of the three `.map()` calls.

**Upcoming tab** (around line 135):
```tsx
{upcoming.map((booking) => (
  <BookingCardServer key={booking.id} booking={booking} />
))}
```

**Past tab** (around line 152):
```tsx
{completed.map((booking) => (
  <BookingCardServer key={booking.id} booking={booking} />
))}
```

**Cancelled tab** (around line 169):
```tsx
{cancelled.map((booking) => (
  <BookingCardServer key={booking.id} booking={booking} />
))}
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Run lint**

Run: `npm run lint`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add "app/(protected)/(customer)/bookings/page.tsx"
git commit -m "refactor(bookings): wire BookingCard to BookingCardServer for real court data"
```

---

## Verification

After all tasks:

1. Start dev server: `npm run dev`
2. Navigate to `http://localhost:3000/bookings`
3. Verify each booking card shows the **real court name** (Court 1 - Main, Court 2 - Standard, Court 3 - Championship) and **real venue name** from the DB — not "Unknown Court" / "Unknown Venue"
4. The tabs (Upcoming / Past / Cancelled) should still render correctly

**Expected court names by booking:**
| Booking | Court Name |
|---------|-----------|
| b1 | Court 2 - Standard |
| b2 | Court 2 - Standard |
| b3 | Court 3 - Championship |
| b4 | Court 2 - Standard |
| b5 | Court 1 - Main |

---

## Self-Review Checklist

- [ ] `getCourtById` follows the same field mapping pattern as `getCourts` (`sportType.name.toLowerCase()`, `Number(decimal)` conversions)
- [ ] `getCourtById` returns `null` on not-found, no `withErrorHandling` wrapper (incompatible with `Court | null` return type — deviation documented in Security Considerations section)
- [ ] All 5 booking `courtId` values updated to real UUIDs
- [ ] `BookingCard` receives `court: Court` prop and no longer imports `getCourtById` from mock-data
- [ ] `BookingCardServer` is async and calls `getCourtById(booking.courtId)` directly (no server action wrapper — this is a DB query, not a mutation)
- [ ] `EMPTY_COURT` fallback still used in `BookingCardServer` when `court` is `null`
- [ ] `Court` type is imported in `page.tsx`
- [ ] `BookingCard` is exported from `page.tsx` (required for `BookingCardServer` import from `../page`)
- [ ] No leftover `getCourtById` import from `@/lib/mock-data` in `page.tsx`
- [ ] `SportType` remains in `page.tsx` imports (required by `EMPTY_COURT` type annotation — do NOT remove)
- [ ] All three `.map()` calls updated to use `BookingCardServer` instead of `BookingCard`
- [ ] `npm run lint` run in every task (Tasks 1, 2, 3, 4 all have lint step)
- [ ] Security considerations documented (A01, A05, A09, `withErrorHandling` deviation)

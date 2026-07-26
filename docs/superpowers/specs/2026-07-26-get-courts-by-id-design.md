# getCourtById Design

## Goal

Add a `getCourtById(uuid: string)` query function to `lib/queries/court.ts` using Prisma, and wire it into the customer bookings page (`app/(protected)/(customer)/bookings/page.tsx`) via a hybrid approach — bookings stay as mock data but court lookups use real DB data.

## Why Hybrid (A1)

The `booking` table does not yet exist in the database. Real booking records cannot be fetched until the table is created. The hybrid approach gives an immediate win: real court data (name, venue, price, images) displayed in the bookings page without waiting for the booking table.

## Files Affected

| File | Change |
|------|--------|
| `lib/queries/court.ts` | Add `getCourtById` function — read-only query goes in `lib/queries/` per `docs/workflow/03-developer-guide.md` and `06-backend-conventions.md` (server actions are FormData write ops only) |
| `lib/mock-data.ts` | Update mock booking `courtId` values to real UUIDs |
| `app/(protected)/(customer)/bookings/page.tsx` | Export `BookingCard`, accept `court` prop, remove mock `getCourtById` call |
| `app/(protected)/(customer)/bookings/_components/booking-card-server.tsx` | **New** — server component, fetches court via `getCourtById`, renders `BookingCard` |

## 1. `getCourtById` — `lib/queries/court.ts`

Signature:
```typescript
export async function getCourtById(uuid: string): Promise<Court | null>
```

Behavior:
- `prisma.court.findUnique` with `where: { uuid }`
- `include: { venue: true, sportType: true, operatingHours: true }`
- Returns `null` if not found (no throw)
- Same field mapping as `getCourts`:
  - `sportType.name` → lowercased `Court['sport']`
  - JSON strings → parsed arrays for `images`, `amenities`, `rules`
  - `Decimal` → `Number()` for `pricePerHour`, `rating`
  - `openTime`/`closeTime` → sliced to `"HH:mm"` string format
  - `coordinates` → parsed JSON or `undefined`
- No `withErrorHandling` wrapper — error handling is explicit: returns `null` on not-found (no throw), which is the required return type. `withErrorHandling` throws on error and returns `T`, incompatible with `Promise<Court | null>`.

## 2. Mock Data Update — `lib/mock-data.ts`

Update the `bookings` array so each entry's `courtId` field matches a real `court.uuid` from the database.

Known real UUIDs from DB seed:
| mock `booking.courtId` | Real `court.uuid` | court name |
|------------------------|-------------------|------------|
| `'c1'` | `'55afb054-c68b-436f-abae-b26c3936021f'` | Court 2 - Standard |
| `'c2'` | `'55afb054-c68b-436f-abae-b26c3936021f'` | Court 2 - Standard |
| `'c3'` | `'006ff241-88c8-4260-86fb-8466970d7c08'` | Court 3 - Championship |
| `'c5'` | (no court 5 in DB yet — use `'9db92a31-1695-4242-b932-cbf34752d7b2'` for now) | Court 1 - Main |

The `getCourtById` in mock-data is kept for other consumers (e.g. any other file importing it from `@/lib/mock-data`) but is no longer used by `bookings/page.tsx`.

## 3. Bookings Page — `app/(protected)/(customer)/bookings/`

### Approach: Server Component Boundary

`BookingsPage` is a `'use client'` component — it cannot directly call Prisma. The pattern from `docs/workflow/03-developer-guide.md` for mixing server and client components: create a server component that fetches data and renders a client presentational component.

**Chosen approach:** Create `booking-card-server.tsx` (server component) that fetches court data and renders `BookingCard` (client) with the court pre-populated.

```
bookings/
├── page.tsx                    ← client component (useState, tabs)
└── _components/
    └── booking-card-server.tsx  ← server component, fetches court
```

### `booking-card-server.tsx`

```tsx
// app/(protected)/(customer)/bookings/_components/booking-card-server.tsx
import { getCourtById } from '@/lib/queries/court';
import { BookingCard } from '../page';
import { EMPTY_COURT } from '../page';

export async function BookingCardServer({ booking }: { booking: Booking }) {
  const court = await getCourtById(booking.courtId);
  return <BookingCard booking={booking} court={court ?? EMPTY_COURT} />;
}
```

**Why no server action needed:** `getCourtById` is an async function called from a server component — it can be `await`ed directly. Server actions (`'use server'`) are required only when a *client* component needs to call a server function via `startTransition`. A server component rendering inside a client's `.map()` is still rendered server-side and can await Prisma queries directly.

### `page.tsx` changes

1. Export `BookingCard` from `page.tsx` (currently not exported — rename to `BookingCard` and add `export`)
2. Pass `court: Court` as a prop to `BookingCard` instead of calling `getCourtById` internally
3. Update the `.map()` in each tab to render `<BookingCardServer booking={booking} />` instead of `<BookingCard booking={booking} />`
4. Import `BookingCardServer` from `./_components/booking-card-server`

```tsx
// page.tsx changes
import { BookingCardServer } from './_components/booking-card-server';

function BookingCard({ booking, court }: { booking: Booking; court: Court }) {
  // remove: const court = EMPTY_COURT
  // remove: useState, getCourtById import from mock-data
  // ...
}
```

### Files Affected (updated)

| File | Change |
|------|--------|
| `lib/queries/court.ts` | Add `getCourtById` function — read-only query goes in `lib/queries/` per `docs/workflow/03-developer-guide.md` and `06-backend-conventions.md` (server actions are FormData write ops only) |
| `lib/mock-data.ts` | Update mock booking `courtId` values to real UUIDs |
| `app/(protected)/(customer)/bookings/page.tsx` | Export `BookingCard`, accept `court` prop, remove mock `getCourtById` call |
| `app/(protected)/(customer)/bookings/_components/booking-card-server.tsx` | **New file** — server component, fetches court via `getCourtById`, renders `BookingCard` |

## Data Flow

```
BookingsPage (client, useState mockBookings)
  └── .map(booking => <BookingCardServer booking={booking} />)
        └── BookingCardServer (server) ← await getCourtById(booking.courtId)
              └── BookingCard (client) ← receives court: Court prop
```

## Error Handling

- If `getCourtById` returns `null`, `BookingCardServer` passes `EMPTY_COURT` to `BookingCard`
- `getCourtById` returns `null` on not-found (no throw) — error handling is explicit inline
- No `withErrorHandling` wrapper — `withErrorHandling` throws on error and returns `T`, which is incompatible with `Promise<Court | null>`

## Out of Scope

- Real `booking` table creation
- Auth-gated booking queries
- Any write operations

# Customer Bookings Status Filter — Design

## Changes

### 1. `data/booking-dto.ts` — Add status-filtered query

Add a new function `findCustomerBookingsByStatus(userId, statuses)` that accepts an array of `BookingStatus` values and filters bookings by those statuses.

```ts
// In data/booking-dto.ts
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

### 2. `data/dto-helpers.ts` — Remove `mapStatusToUI`

Delete the `mapStatusToUI` function entirely. It is no longer needed.

### 3. `data/booking-dto.ts` — Update existing functions that use `mapStatusToUI`

`findRecentBookings` and `findAdminBookings` both call `mapStatusToUI(b.status)`. Replace with `b.status.toString().toLowerCase()` so the returned `status` field is a lowercase string (e.g., `"confirmed"`, `"completed"`).

```ts
// Before
status: mapStatusToUI(b.status),

// After
status: b.status.toString().toLowerCase(),
```

Also remove the import of `mapStatusToUI` from `dto-helpers.ts`.

### 4. `app/(protected)/customer/bookings/_components/booking-card.tsx` — Replace `mapStatusToUI`

Line 38: `{mapStatusToUI(booking.status)}` → `{booking.status.toString().toLowerCase()}`

Remove the import of `mapStatusToUI` from `@/data/dto-helpers`.

## Files Modified

| File | Change |
|------|--------|
| `data/booking-dto.ts` | Add `findCustomerBookingsByStatus`; update `findRecentBookings` and `findAdminBookings` to use `.toLowerCase()`; remove `mapStatusToUI` import |
| `data/dto-helpers.ts` | Remove `mapStatusToUI` function |
| `app/(protected)/customer/bookings/_components/booking-card.tsx` | Replace `mapStatusToUI` call with `.toLowerCase()`; remove import |

## No Type Changes

`AdminBookingDTO.status` is typed as `string`, so `findRecentBookings` and `findAdminBookings` returning a lowercase string remains compatible. `CustomerBookingDTO.status` remains `BookingStatus` enum — unchanged.

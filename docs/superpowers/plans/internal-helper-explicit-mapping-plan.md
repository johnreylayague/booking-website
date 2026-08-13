# Internal helpers — explicit Prisma → DTO mapping

## Objective

Replace the implicit structural-subtyping pattern in the 3 internal helpers of `data/booking-dto.ts` with explicit field-mapping in the function body, matching the pattern used by the public DTO functions (`findBookingByRef`, `findRecentBookings`, `findAdminBookings`).

The previous task added return-type annotations but kept the bodies returning Prisma rows directly. TypeScript accepted it because the Prisma row is a wider type (structural subtyping) — but the DTO contract was invisible at the implementation site. This closes the gap.

## Current Behavior

`data/booking-dto.ts:154-187`:

```ts
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  return prisma.operatingHours.findFirst({       // ← Prisma's full row returned directly
    where: { courtId, dayOfWeek },
  });
}

export async function findConfirmedBookingsForCourtDate(
  courtId: number,
  date: Date
): Promise<ConfirmedBookingSlotDTO[]> {
  return prisma.booking.findMany({               // ← Prisma row returned directly
    where: { courtId, date, status: BookingStatus.CONFIRMED },
    select: { startTime: true, endTime: true },
  });
}

export async function findBlockedSlotsForCourt(
  courtId: number
): Promise<BlockedTimeDTO[]> {
  return prisma.blockedSlot.findMany({          // ← Prisma row returned directly
    where: { courtId },
  });
}
```

The return-type annotations work via structural subtyping. Readers comparing the function body to the return type have to do mental work to know what's actually exposed.

## Approach

Each body explicitly maps the Prisma row to the DTO shape:

- `findOperatingHoursForDay` — await + null-check + return `{ closed, openTime, closeTime }` or `null`.
- `findConfirmedBookingsForCourtDate` — keep the `select` clause (it shapes the Prisma query) but add `.map(row => ({ startTime, endTime }))` after the await.
- `findBlockedSlotsForCourt` — add `.map(row => ({ date, time }))` after the await.

Keep `Date` as `Date` (no `.toISOString()` conversion) — the service consumer (`getAvailableSlotsForDate`) reads `.getHours()` / `.toISOString()` directly. Converting would force a re-parse.

## Affected Files

| File | Change |
|---|---|
| `data/booking-dto.ts` | Add explicit Prisma → DTO mapping to the 3 internal helpers. No type changes (DTOs already exist). No consumer changes. |

## Code Changes

### Before / after — `findOperatingHoursForDay`

```ts
// before
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  return prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
  });
}
```

```ts
// after
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  const row = await prisma.operatingHours.findFirst({   // ← added await
    where: { courtId, dayOfWeek },
  });
  if (!row) return null;                                // ← added null-check
  return {                                               // ← added explicit mapper
    closed: row.closed,
    openTime: row.openTime,
    closeTime: row.closeTime,
  };
}
```

### Before / after — `findConfirmedBookingsForCourtDate`

```ts
// before
export async function findConfirmedBookingsForCourtDate(
  courtId: number,
  date: Date
): Promise<ConfirmedBookingSlotDTO[]> {
  return prisma.booking.findMany({
    where: { courtId, date, status: BookingStatus.CONFIRMED },
    select: { startTime: true, endTime: true },
  });
}
```

```ts
// after
export async function findConfirmedBookingsForCourtDate(
  courtId: number,
  date: Date
): Promise<ConfirmedBookingSlotDTO[]> {
  const rows = await prisma.booking.findMany({          // ← added await + bind to rows
    where: { courtId, date, status: BookingStatus.CONFIRMED },
    select: { startTime: true, endTime: true },
  });
  return rows.map((row) => ({                            // ← added explicit mapper
    startTime: row.startTime,
    endTime: row.endTime,
  }));
}
```

### Before / after — `findBlockedSlotsForCourt`

```ts
// before
export async function findBlockedSlotsForCourt(
  courtId: number
): Promise<BlockedTimeDTO[]> {
  return prisma.blockedSlot.findMany({
    where: { courtId },
  });
}
```

```ts
// after
export async function findBlockedSlotsForCourt(
  courtId: number
): Promise<BlockedTimeDTO[]> {
  const rows = await prisma.blockedSlot.findMany({       // ← added await + bind to rows
    where: { courtId },
  });
  return rows.map((row) => ({                            // ← added explicit mapper
    date: row.date,
    time: row.time,
  }));
}
```

## Steps

- [x] 1. Replace `findOperatingHoursForDay` body with explicit await + null-check + mapper.
- [x] 2. Replace `findConfirmedBookingsForCourtDate` body with explicit await + `.map()`.
- [x] 3. Replace `findBlockedSlotsForCourt` body with explicit await + `.map()`.
- [x] 4. Verify — `npx tsc --noEmit` returns 0 new errors (12 pre-existing baseline). `npm run lint` returns 0 new problems (36 pre-existing baseline). MCP error gate: `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.

## Risks

- **Behavior unchanged** — the explicit mapper produces the same values the implicit return did (same field selection, same types). The single consumer (`lib/services/booking-service.ts:getAvailableSlotsForDate`) reads the same fields it read before.
- **TypeScript still accepts the Prisma row → DTO conversion** because the mapper explicitly picks the DTO fields. Same compile-time guarantee.
- **`Date` fields stay as `Date`** — no conversion. The service uses `.getHours()` / `.toISOString()` directly.
- **The 4 primitives and 4 public DTOs are out of scope** — primitives return scalars; public DTOs already have explicit mappers.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 12 pre-existing errors in `.next/{dev,types}/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, `app/(public)/courts/[id]/page.tsx`, `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 36 pre-existing problems are out of scope.
3. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `test_connection` healthy; `SELECT 1` returns 1.
4. **Grep spot-check** — `git grep "findOperatingHoursForDay\|findConfirmedBookingsForCourtDate\|findBlockedSlotsForCourt"` confirms only `data/booking-dto.ts` defines them and `lib/services/booking-service.ts:getAvailableSlotsForDate` is the sole consumer. The service still reads the same fields (`.closed`, `.openTime.getHours()`, `.closeTime.getHours()`, `.startTime.getHours()`, `.endTime.getHours()`, `.date.toISOString()`, `.time.toISOString()`).

## Deviations

(empty until implementation begins)
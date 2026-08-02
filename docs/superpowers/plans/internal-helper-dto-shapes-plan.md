# Internal helper DTO shapes (booking-dto.ts)

## Objective

Give the 3 internal helpers in `data/booking-dto.ts` explicit DTO return shapes, so the file's contract is honest — every public function declares what it returns. This is the "strict reading" follow-up the prior `audit-and-fix-dto-return-types-plan.md` carved out for later.

The 4 primitive-returning functions (`countBookingsInRange`, `aggregateRevenueInRange`, `countTotalCourts`, `countAdminBookings`) are scalars and have no fields to "shape" — out of scope.

## Current Behavior

`data/booking-dto.ts:148-171` — these 3 functions return implicit Prisma row types:

```ts
/** Find operating hours for a court on a given day-of-week. */
export async function findOperatingHoursForDay(courtId: number, dayOfWeek: number) {
  return prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
  });
}

/** Find confirmed bookings for a court on a date (start/end times only). */
export async function findConfirmedBookingsForCourtDate(courtId: number, date: Date) {
  return prisma.booking.findMany({
    where: { courtId, date, status: BookingStatus.CONFIRMED },
    select: { startTime: true, endTime: true },
  });
}

/** Find blocked slots for a court. */
export async function findBlockedSlotsForCourt(courtId: number) {
  return prisma.blockedSlot.findMany({ where: { courtId } });
}
```

- `findOperatingHoursForDay` returns `OperatingHoursGetPayload<{}> | null` (Prisma's inferred type, all fields).
- `findConfirmedBookingsForCourtDate` returns `Array<{ startTime: Date; endTime: Date }>` (the `select` clause shapes it).
- `findBlockedSlotsForCourt` returns the full Prisma row (`BlockedSlotGetPayload<{}>`).

The shape is implicit — readers have to infer it from the Prisma call. Worse, the file's header comment (`data/booking-dto.ts:14-24`) explicitly says internal helpers "still return raw Prisma rows — they're building blocks", but "raw Prisma row" is an inconsistent unit — it leaks a Prisma row type across the DTO file boundary.

## Approach

Add 3 small DTO interfaces to `lib/dto/booking.ts` (the booking-domain DTO file where `AdminBookingDTO` / `AdminBookingDetailDTO` / `BookingConfirmationDTO` already live). Annotate each helper with an explicit `Promise<...> | null` (or `Promise<...>`) return type.

**Decision: keep `Date` types in the new DTOs (do NOT convert to strings).** Rationale:

- The single consumer is `lib/services/booking-service.ts:getAvailableSlotsForDate` (file:120-160). It reads `openTime.getHours()`, `closeTime.getHours()`, `startTime.getHours()`, `endTime.getHours()`, `slot.date.toISOString()`, `slot.time.toISOString()` — it already operates on `Date` objects. Converting to strings would force the service to call `parseTimeOfDay(...)` on every hour-extraction, adding work for no benefit.
- These are internal building blocks (per the carve-out). The public DTO string-conversion rule exists because UI components shouldn't deal with `Date` timezones. The service can.
- TypeScript structural subtyping means a Prisma row is assignable to the narrower DTO shape, so the function bodies don't need any change — just add the annotation.

**Decision: DTOs go in `lib/dto/booking.ts`, not `data/dto-types.ts`.** Rationale:

- These are the booking domain's internal DTOs. Putting them in the booking DTO file keeps related types together (`AdminBookingDTO` lives there; `OperatingHoursDTO` is consumed in the same orchestration).
- `data/dto-types.ts` holds aggregate / Prisma-row types (`BookingRevenueAggregate`, etc.). These are narrower row shapes, not Prisma rows — they belong with the user-facing DTOs.

## Affected Files

| File | Change |
|---|---|
| `lib/dto/booking.ts` | Add 3 interfaces: `OperatingHoursDTO`, `ConfirmedBookingSlotDTO`, `BlockedTimeDTO`. |
| `data/booking-dto.ts` | Import the 3 types. Annotate `findOperatingHoursForDay` → `Promise<OperatingHoursDTO \| null>`, `findConfirmedBookingsForCourtDate` → `Promise<ConfirmedBookingSlotDTO[]>`, `findBlockedSlotsForCourt` → `Promise<BlockedTimeDTO[]>`. No body changes. |
| (other) | No change. `lib/services/booking-service.ts:getAvailableSlotsForDate` continues to read `.closed`, `.openTime.getHours()`, `.closeTime.getHours()`, `.startTime.getHours()`, `.endTime.getHours()`, `.date.toISOString()`, `.time.toISOString()` — all present on the narrower DTO shapes. |

## Code Changes

### Before / after — `lib/dto/booking.ts` (add 3 interfaces)

```ts
// before — file ends after `DashboardDataDTO`
export interface DashboardDataDTO {
  todaysBookings: number;
  todaysRevenue: number;
  totalCourts: number;
  upcomingBookings: number;
  recentBookings: AdminBookingDTO[];
}
```

```ts
// after — appended below DashboardDataDTO

/**
 * Result of `data/booking-dto.ts:findOperatingHoursForDay`.
 * Internal building block for the slot-availability computation —
 * consumed only by `lib/services/booking-service.ts:getAvailableSlotsForDate`.
 * Kept as `Date` (matches the Prisma row) because the service reads
 * `.getHours()` directly; converting to strings would force a re-parse.
 */
export interface OperatingHoursDTO {
  closed: boolean;
  openTime: Date;
  closeTime: Date;
}

/**
 * Result of `data/booking-dto.ts:findConfirmedBookingsForCourtDate`.
 * The DTO selects only `startTime` + `endTime` from `prisma.booking`
 * (slot-overlap detection doesn't need court/user/status).
 */
export interface ConfirmedBookingSlotDTO {
  startTime: Date;
  endTime: Date;
}

/**
 * Result of `data/booking-dto.ts:findBlockedSlotsForCourt`.
 * Returns all blocked slots for a court; the service filters to the
 * requested date in code. Named `BlockedTimeDTO` (not `BlockedSlotDTO`)
 * to avoid colliding with `lib/dto/availability.ts:BlockedSlotDTO`,
 * which has a wider shape (id, courtId, reason).
 */
export interface BlockedTimeDTO {
  date: Date;
  time: Date;
}
```

### Before / after — `data/booking-dto.ts` imports

```ts
// before
import type { AdminBookingDTO, AdminBookingDetailDTO } from '@/lib/dto/booking';
```

```ts
// after
import type {
  AdminBookingDTO,
  AdminBookingDetailDTO,
  BlockedTimeDTO,
  ConfirmedBookingSlotDTO,
  OperatingHoursDTO,
} from '@/lib/dto/booking';
```

### Before / after — `data/booking-dto.ts:148-152` (findOperatingHoursForDay)

```ts
// before — implicit return
export async function findOperatingHoursForDay(courtId: number, dayOfWeek: number) {
  return prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
  });
}
```

```ts
// after — explicit DTO return
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  return prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
  });
}
```

### Before / after — `data/booking-dto.ts:155-164` (findConfirmedBookingsForCourtDate)

```ts
// before — implicit return
export async function findConfirmedBookingsForCourtDate(courtId: number, date: Date) {
  return prisma.booking.findMany({
    where: { courtId, date, status: BookingStatus.CONFIRMED },
    select: { startTime: true, endTime: true },
  });
}
```

```ts
// after — explicit DTO return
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

### Before / after — `data/booking-dto.ts:167-171` (findBlockedSlotsForCourt)

```ts
// before — implicit return
export async function findBlockedSlotsForCourt(courtId: number) {
  return prisma.blockedSlot.findMany({
    where: { courtId },
  });
}
```

```ts
// after — explicit DTO return
export async function findBlockedSlotsForCourt(
  courtId: number
): Promise<BlockedTimeDTO[]> {
  return prisma.blockedSlot.findMany({
    where: { courtId },
  });
}
```

## Steps

- [x] 1. Add the 3 interfaces (`OperatingHoursDTO`, `ConfirmedBookingSlotDTO`, `BlockedTimeDTO`) to `lib/dto/booking.ts` after `DashboardDataDTO`. Use the JSDoc above to explain origin + rationale.
- [x] 2. Update `data/booking-dto.ts` imports — extend the `lib/dto/booking` type import to include the 3 new types.
- [x] 3. Annotate `findOperatingHoursForDay` with `Promise<OperatingHoursDTO | null>`.
- [x] 4. Annotate `findConfirmedBookingsForCourtDate` with `Promise<ConfirmedBookingSlotDTO[]>`.
- [x] 5. Annotate `findBlockedSlotsForCourt` with `Promise<BlockedTimeDTO[]>`.
- [ ] 6. Verify — `npx tsc --noEmit` returns 0 new errors. `npm run lint` returns 0 new warnings. MCP error gate: `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1. The 11 pre-existing tsc errors and 36 pre-existing lint problems are out of scope.

## Risks

- **TypeScript structural subtyping**: the Prisma row is wider than the DTO shape; this is valid (assigning a wider object to a narrower type is allowed). tsc confirms.
- **`BlockedTimeDTO` name collision with `BlockedSlotDTO`**: deliberately avoided by renaming — `BlockedSlotDTO` already lives in `lib/dto/availability.ts` with a wider shape (`{ id, courtId, date, time, reason }`). If a future refactor unifies the two, the rename can be revisited.
- **Service untouched**: `getAvailableSlotsForDate` reads only fields present on the narrower DTOs, so no body changes. If someone later adds a service access to a Prisma-only field (e.g. `slot.reason`), tsc will catch it — the type now acts as the contract.
- **The 4 primitive-returning functions (`count*`, `aggregateRevenueInRange`)**: out of scope. They return scalars (number / aggregate); there are no fields to shape.
- **`BookingStatus` import in `booking-dto.ts:3`**: still needed for the `status: BookingStatus.CONFIRMED` filter inside `findConfirmedBookingsForCourtDate`. No import change.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. The 11 pre-existing errors in `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 36 pre-existing problems are out of scope.
3. **MCP error gate**:
   - `mcp__next-devtools__nextjs_index` discovers the running dev server.
   - `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`.
   - `mcp__mysql__test_connection` → `connected: true`.
   - `mcp__mysql__run_select_query --query="SELECT 1 AS ok"` → 1 row.
4. **Spot-grep** — `git grep "findOperatingHoursForDay\|findConfirmedBookingsForCourtDate\|findBlockedSlotsForCourt"` shows only `data/booking-dto.ts` defining them and `lib/services/booking-service.ts` consuming them (no other callers). The service still compiles because every field it reads is on the narrower DTO.

## Deviations

- **Stale header + section comments updated.** The file's top-level comment (`data/booking-dto.ts:19-21`) said internal helpers "still return raw Prisma rows". The section banner above the helpers (line 159) said "Internal building blocks (Prisma rows...)". Both are now wrong. Updated both to reflect the new narrow-DTO contract. Not a behavior change — pure doc clarification.
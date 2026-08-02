# Restore `data/` refactor — query-focused with explicit shapes

## Objective

Restore `data/*.ts` to its refactored state: **pure Prisma wrappers, every public function returns a typed DTO shape with explicit Prisma → DTO mapping**. Move auth/orchestration back to `services/` (which the user just restored). All type interfaces centralized in `data/dto-types.ts`.

This re-applies the work from these prior plans:
- `dto-files-return-dto-shapes-plan.md`
- `audit-and-fix-dto-return-types-plan.md`
- `internal-helper-dto-shapes-plan.md`
- `internal-helper-explicit-mapping-plan.md`
- `service-layer-booking-domain-plan.md`
- `service-layer-availability-page-domain-plan.md`

## Current Behavior (pre-refactor, restored from git)

The `data/` files today have:

- **Inline auth** (`requirePermission`, `getSessionUserDTO`) inside `data/booking-dto.ts`, `data/availability-dto.ts`
- **Inline orchestration** (slot computation, dashboard composition, pagination) inside `data/booking-dto.ts`
- **Inline gate** (`requirePageAccess`, `matchPage`) inside `data/page-dto.ts`
- **Type definitions scattered**: `BookingDTO` + `BookingConfirmationDTO` in `data/booking-dto.ts`; `CourtDTO` in `data/dto-helpers.ts`
- **Auth helpers duplicated**: `requirePermission` + `can` exist in BOTH `data/permissions-dto.ts` AND `data/dto-helpers.ts` AND `services/permission-service.ts`
- **Function names** use `get*` prefix (e.g., `getBookingDTO`, `getCourtsDTO`, `getAdminDashboardData`) — not the `find*/count*/aggregate*/create*` convention

`data/page-dto.ts` also still has `getPageNavByPath` (was supposed to be moved out).

## Approach

1. Populate `data/dto-types.ts` with all 5 interfaces: `BookingDTO`, `BookingConfirmationDTO`, `CourtDTO`, `BookingRevenueAggregate`, `ReviewDTO`
2. Rewrite `data/booking-dto.ts` — pure Prisma wrappers, typed returns, explicit mapping, no auth, function names `find*/count*/aggregate*/create*`
3. Rewrite `data/availability-dto.ts` — pure Prisma wrappers, no auth
4. Rewrite `data/page-dto.ts` — pure Prisma wrappers, no auth, no gate, no `getPageNavByPath`
5. Rewrite `data/court-dto.ts` — pure Prisma wrapper, `CourtDTO` imported from `./dto-types`
6. Trim `data/dto-helpers.ts` — remove `CourtDTO` interface, remove `can` + `requirePermission`
7. Trim `data/permissions-dto.ts` — remove `can`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `requirePermission` (only `getUserPermissions` stays)
8. Re-add 3 interfaces to `lib/dto/booking.ts` — `OperatingHoursDTO`, `ConfirmedBookingSlotDTO`, `BlockedTimeDTO` (these were reverted)
9. Update consumers (services/, actions/, app/) that import from the old locations

## Affected Files

| File | Change |
|---|---|
| `data/dto-types.ts` | Add `BookingDTO`, `BookingConfirmationDTO`, `CourtDTO` (full); keep `BookingRevenueAggregate`, `ReviewDTO`. Update header docstring. |
| `data/booking-dto.ts` | Rewrite as pure prisma wrappers: `findBookingByRef`, `findRecentBookings`, `findAdminBookings`, `countBookingsInRange`, `aggregateRevenueInRange`, `countTotalCourts`, `countAdminBookings`, `findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt`, `createBookingRecord`. Remove `BookingDTO`/`BookingConfirmationDTO` interfaces (moved to dto-types). Remove auth/orchestration. |
| `data/availability-dto.ts` | Rewrite as pure prisma wrappers: `findAllCourts`, `findBlockedSlotsForCourtOnDate`, `createBlockedSlotRecord`, `deleteBlockedSlotRecord`. Remove auth. |
| `data/page-dto.ts` | Rewrite as pure prisma wrappers: `findAllActivePages`, `findAllPages`, `findPageByPath`, `findPageById`. Remove `getPageNavByPath` (in services/), `matchPage` and `requirePageAccess` (in services/). |
| `data/court-dto.ts` | Rewrite as pure prisma wrapper: `getCourtDTO` returns `CourtDTO` imported from `./dto-types`. |
| `data/dto-helpers.ts` | Remove `CourtDTO` interface, `can`, `requirePermission` functions. Keep formatters, parsers, mappers, `hasPermission`, `matchGlob`, `scoreSpecificity`. Drop unused imports. |
| `data/permissions-dto.ts` | Remove `can`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `requirePermission`. Keep only `getUserPermissions`. Drop unused imports. |
| `lib/dto/booking.ts` | Re-add `OperatingHoursDTO`, `ConfirmedBookingSlotDTO`, `BlockedTimeDTO` (reverted by recent changes). |
| `services/*.ts` | Unchanged — they already expect the refactored data/ shape. |
| `actions/*.ts` | Likely need import updates if they were importing `requirePermission`/`can` from `@/data/permissions-dto` instead of `@/services/permission-service`. |
| (other) | TBD based on grep. |

## Code Changes (high-level)

### `data/dto-types.ts` — new content

```ts
/**
 * Central type registry for the DTO layer.
 *
 * User-facing DTOs returned by `data/*-dto.ts` functions and consumed
 * by `services/`, `actions/`, and UI components. Internal-only types
 * (the DTO row shapes returned by services) live alongside.
 */
import type { Decimal } from '@prisma/client/runtime/client';
import type { SportType } from '@/lib/types';

export interface BookingRevenueAggregate { _sum: { total: Decimal | null } }
export interface ReviewDTO { id; courtId; userId; userName; rating; comment; createdAt }
export interface BookingDTO { referenceNumber: string }
export interface BookingConfirmationDTO { referenceNumber; courtName; venue; date; startTime; endTime; total }
export interface CourtDTO { /* 20+ fields from the original CourtDTO */ }
```

### `data/booking-dto.ts` — public DTO-returning queries

Each function: `find*`/`count*`/`aggregate*`/`create*`. Body = prisma query + explicit mapper. No auth, no orchestration.

- `findBookingByRef(ref): Promise<BookingConfirmationDTO | null>`
- `findRecentBookings(limit): Promise<AdminBookingDTO[]>`
- `findAdminBookings({ where, skip, take }): Promise<AdminBookingDetailDTO[]>`
- `countBookingsInRange(where): Promise<number>`
- `aggregateRevenueInRange(where): Promise<BookingRevenueAggregate>`
- `countTotalCourts(): Promise<number>`
- `countAdminBookings(where): Promise<number>`
- Internal helpers (narrow DTOs, explicit mapping):
  - `findOperatingHoursForDay(courtId, dayOfWeek): Promise<OperatingHoursDTO | null>`
  - `findConfirmedBookingsForCourtDate(courtId, date): Promise<ConfirmedBookingSlotDTO[]>`
  - `findBlockedSlotsForCourt(courtId): Promise<BlockedTimeDTO[]>`
- `createBookingRecord(data): Promise<BookingDTO>`

### `data/availability-dto.ts` — pure prisma wrappers

- `findAllCourts(): Promise<CourtDTO[]>` (returns from `lib/dto/availability.ts`)
- `findBlockedSlotsForCourtOnDate(courtId, dateStr): Promise<BlockedSlotDTO[]>`
- `createBlockedSlotRecord(input: { courtId; date; time }): Promise<void>`
- `deleteBlockedSlotRecord(input: { courtId; date; time }): Promise<void>`

### `data/page-dto.ts` — pure prisma wrappers

- `findAllActivePages = cache(...): Promise<PageNavDTO[]>`
- `findAllPages = cache(...): Promise<PageDTO[]>`
- `findPageByPath = cache(...): Promise<PageDTO | null>`
- `findPageById(id): Promise<PageDTO | null>`

(No gate, no matchPage, no getPageNavByPath — those are in services/.)

### `data/court-dto.ts` — pure prisma wrapper

```ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO } from './dto-types';

export async function getCourtDTO(uuid: string): Promise<CourtDTO | null> {
  const court = await prisma.court.findUnique({ ... });
  if (!court) return null;
  return { /* explicit mapping */ };
}
```

### `data/dto-helpers.ts` — trim

- KEEP: `formatDate`, `formatTime`, `parseLocalDate`, `parseTimeOfDay`, `mapStatusToUI`, `hasPermission`, `matchGlob`, `scoreSpecificity`
- REMOVE: `CourtDTO` interface, `can`, `requirePermission`
- Drop now-unused imports: `getSessionUserDTO`, `getUserPermissions`, `SportType`

### `data/permissions-dto.ts` — trim

- KEEP: `getUserPermissions` (cached)
- REMOVE: `can`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `requirePermission`
- Drop now-unused imports: `getSessionUserDTO`

### `lib/dto/booking.ts` — re-add 3 interfaces

Append after `DashboardDataDTO`:

```ts
export interface OperatingHoursDTO { closed: boolean; openTime: Date; closeTime: Date }
export interface ConfirmedBookingSlotDTO { startTime: Date; endTime: Date }
export interface BlockedTimeDTO { date: Date; time: Date }
```

## Steps

- [ ] 1. Populate `data/dto-types.ts` with all 5 interfaces + updated imports + docstring.
- [ ] 2. Rewrite `data/booking-dto.ts` as pure prisma wrappers with explicit DTO returns.
- [ ] 3. Rewrite `data/availability-dto.ts` as pure prisma wrappers.
- [ ] 4. Rewrite `data/page-dto.ts` as pure prisma wrappers (no getPageNavByPath, no matchPage, no requirePageAccess).
- [ ] 5. Rewrite `data/court-dto.ts` as pure prisma wrapper.
- [ ] 6. Trim `data/dto-helpers.ts` (remove CourtDTO, can, requirePermission).
- [ ] 7. Trim `data/permissions-dto.ts` (remove all auth helpers except getUserPermissions).
- [ ] 8. Re-add `OperatingHoursDTO`, `ConfirmedBookingSlotDTO`, `BlockedTimeDTO` to `lib/dto/booking.ts`.
- [ ] 9. Update consumer imports if any point at removed functions from `data/permissions-dto`.
- [ ] 10. Verify — `tsc --noEmit` returns to baseline (~11 errors), `npm run lint` 36 baseline, MCP error gate.

## Risks

- **Large surface** — 7 data/ files + 1 lib/dto/ file rewritten. ~600 lines of code changes.
- **TypeScript will catch any missed consumer** — if a service/action still imports `requirePermission` from `@/data/permissions-dto` after step 7, tsc will error.
- **`services/` was just restored** — they expect the refactored data/ shape. So after this plan, `services/` should compile cleanly.
- **UTF-8 corruption risk** in any hand-written content. Use explicit UTF-8 read/write, prefer `Edit` over `Write` for partial changes.
- **The pre-refactor data files contain inline auth** that the data/ files in the refactored plan intentionally lack. The plan removes all of it; any consumer that depended on auth via the data/ call site will break. Mitigation: services/, not data/, is the auth layer. Update consumers to call `requirePermission` from `services/permission-service` first, then call the data/ query.

## Verification Strategy

1. **Type check** — `tsc --noEmit` returns to the 11-error baseline. Same files as before: `.next/{dev,types}/validator.ts`, `app/(protected)/customer/bookings/page.tsx` (or similar), `app/(public)/courts/[id]/page.tsx`, `lib/mock-data.ts`.
2. **Lint** — `npm run lint` returns 36 baseline.
3. **MCP gate** — `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.
4. **Spot checks**:
   - `grep -rE "requirePermission.*@/data/permissions-dto" --include="*.ts"` → 0 hits (no DTO file should call auth)
   - `grep -rE "@/data/(booking|availability|page|court)-dto" services/ actions/` → consumers exist
   - `grep -rE "getPageNavByPath|matchPage|requirePageAccess" data/` → 0 hits (all moved to services/)

## Deviations

(empty until implementation begins)
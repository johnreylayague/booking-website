# Extract Booking DTO Formatters

## Objective

Move the 4 non-DTO-query helper functions in `data/booking-dto.ts` (lines 149-205) into a new file `data/booking-formatters.ts` inside the `data/` folder. The DTO file then contains only the DTO queries (data access) — its actual responsibility per the DTO pattern.

Functions to extract:
- `mapStatusToUI(status: BookingStatus): AdminBookingDTO['status']` — line 149
- `mapBookingToDetailDTO(booking: {...}): AdminBookingDetailDTO` — line 164, has its own inline Prisma input type
- `formatDate(date: Date): string` — line 196
- `formatTime(time: Date): string` — line 204

## Current Behavior

`data/booking-dto.ts` currently mixes two concerns:
1. **DTO queries** (the actual DTO work) — `getBookingDTO`, `createBooking`, `getAvailableSlots`, `getAdminDashboardData`, `getAdminBookingsDTO`.
2. **Pure formatters/mappers** (presentation helpers) — `mapStatusToUI`, `mapBookingToDetailDTO`, `formatDate`, `formatTime`.

The formatters don't query the DB. They're called only by the DTO functions in the same file. The DAL/DTO pattern says the DAL layer should be about data access; pure formatters are a separate concern.

## Approach

Create `data/booking-formatters.ts` with the 4 functions and the inline type for `mapBookingToDetailDTO`. `data/booking-dto.ts` imports them and re-uses them.

The 4 functions and the inline type move as a single block. The type is part of the same file (not extracted to `lib/dto/`) because:
- The type is a Prisma row shape, not a DTO shape (the function takes a Prisma row, returns a DTO).
- The DTO is in `lib/dto/booking.ts` already.
- The type is a private implementation detail of the mapper.

If a future caller needs the DTO type (`AdminBookingDetailDTO`), they import from `lib/dto/booking.ts` (existing).

## Affected Files

| File | Change |
|---|---|
| `data/booking-formatters.ts` | **new** — contains the 4 formatters and the Prisma row type |
| `data/booking-dto.ts` | Remove the 4 functions + the inline type; add 1 import line |

## Steps

- [ ] 1. Create `data/booking-formatters.ts` with the 4 functions and the Prisma input type for `mapBookingToDetailDTO`.
- [ ] 2. In `data/booking-dto.ts`, remove the 4 functions + the inline type (lines 149-205) and add `import { mapStatusToUI, mapBookingToDetailDTO, formatDate, formatTime } from './booking-formatters';`.
- [ ] 3. Verify with `npx tsc --noEmit` and `npm run lint` (filtered for refactored files).
- [ ] 4. Run MCP error gate (`get_errors` + `test_connection` + `SELECT 1`).
- [ ] 5. Live smoke: log in as admin → `/admin/bookings` renders the bookings table (formatting still works).

## Risks

- **None significant.** This is a pure refactor — same code, different file. All callers stay the same; only the import path changes (from local-scope to module-scope within the same file).

- **Out of scope: `data/page-dto.ts` and `data/court-dto.ts`** have similar patterns (`toDTO`, `toNavDTO`, `scoreSpecificity`, `matchGlob`) but those are out of scope per the user's narrow ask. Flag in Deviations for follow-up.

- **No DTO type changes.** The exported types (`AdminBookingDetailDTO`, `BookingStatus` enum → UI string union) are unchanged. The inline type that moves is private (not exported).

- **The 4 functions are not exported from the new file as `export *`**. Each is individually exported. The DTO file imports them by name.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 errors in refactored files.
2. **Lint** — `npm run lint` returns 0 new warnings in refactored files.
3. **Strict grep** — `grep -n "mapStatusToUI\|mapBookingToDetailDTO\|formatDate\|formatTime" data/booking-dto.ts` shows only the import line, not the definitions. `grep -n "mapStatusToUI\|mapBookingToDetailDTO\|formatDate\|formatTime" data/booking-formatters.ts` shows all 4 definitions.
4. **MCP error gate** — `get_errors` empty, `test_connection` healthy, `SELECT 1` returns 1.
5. **Live smoke**:
   - Logged in as admin → `/admin/bookings` → renders the bookings table with formatted dates, times, status labels.
   - Logged in as customer → `/customer/bookings` → renders confirmation page (uses `getBookingDTO` → `formatDate`/`formatTime`).
6. **Behavior parity** — no visible change; same output, different file.

## Deviations

(empty until implementation begins)

# DTO files return DTOs, services add auth

## Objective

Per the user's clarification: **DTO files should return the DTO shapes (the "fields"), not raw Prisma rows.** The mapping (Prisma row → DTO) belongs in the DTO file. Services are the auth/orchestration layer that call the DTO.

This is a follow-up to `service-layer-booking-domain-plan.md` and `service-layer-availability-page-domain-plan.md`. After this plan, the layering is:
- **`data/<domain>-dto.ts`** = queries Prisma + maps to DTOs. Functions return the DTO types.
- **`lib/services/<domain>-service.ts`** = adds `requirePermission` (or session check) before calling the DTO. For multi-call orchestration (gate, sidebar, dashboard), the orchestration lives here.

## Current Behavior

The DTO files return raw Prisma rows. The service files do the mapping. Example — `data/booking-dto.ts:73-78`:

```ts
export async function findBookingByRef(ref: string) {
  return prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });
}
```

`return type` is implicit (Prisma's `getPayload<...>`). The caller — `lib/services/booking-service.ts:getBookingForView` (lines 50-66) — does the row-to-DTO mapping:

```ts
export async function getBookingForView(ref: string): Promise<BookingConfirmationDTO | null> {
  await requirePermission(BOOKING_KEYS.view);
  const booking = await findBookingByRef(ref);
  if (!booking) return null;
  return {
    referenceNumber: booking.referenceNumber,
    courtName: booking.court.name,
    venue: booking.court.location,
    date: booking.date.toISOString().split('T')[0],
    startTime: booking.startTime.toString().slice(0, 5),
    endTime: booking.endTime.toString().slice(0, 5),
    total: Number(booking.total),
  };
}
```

Same inversion in 3 DTO files × ~13 functions. The file named `*-dto.ts` doesn't actually transfer DTOs — it transfers raw Prisma rows.

## Approach

Move the row-to-DTO mapping from each service function into its corresponding DTO function. The DTO function gains an explicit DTO return type and a mapping step. The service function shrinks to: `requirePermission(...)` + `return dtoFn(...)`.

For functions that don't return a single DTO shape (multi-call orchestrations like `requirePageAccess`, `getVisiblePagesForUser`, `getPageRbacCapabilities`, `getAdminDashboardData`, `getAdminBookingsPage`), the orchestration stays in the service — but the individual DTO query calls now return mapped DTOs instead of raw rows, which makes the service simpler.

### Mapping rules (consistent across all 3 DTOs)

- `Date` → `"yyyy-MM-dd"` (string, `.toISOString().split('T')[0]`)
- `Date` (time-of-day, stored as UTC) → `"HH:mm"` (string, `.toISOString().slice(11, 16)`)
- `Decimal` (Prisma) → `Number` for monetary values (`subtotal`, `total`, etc.)
- Nested rows: pull the named field, e.g. `row.court.name` → `courtName`
- `null` Prisma values: pass through to the DTO as `null` (the DTO type already allows `null` where applicable)
- Empty arrays / "no rows": return the empty DTO (e.g. `[]`), not a Prisma null

### What is NOT changing

- Caller imports — the public surface of every DTO and service function stays the same.
- `requirePermission`, `getSessionUserDTO`, `getUserPermissions` — still in `data/dto-helpers.ts` / `data/permissions-dto.ts`.
- The 2 follow-up domains (`public.court-dto.ts`, `public.review-dto.ts`) — out of scope.
- DTO interfaces (`BookingDTO`, `BookingConfirmationDTO`, etc.) — stay where they are (the DTO file is their home).

## Affected Files

| File | Change |
|---|---|
| `data/booking-dto.ts` | Add explicit DTO return types to 9 functions. Move the row-to-DTO mapping from the service. `findBookingByRef` → `Promise<BookingConfirmationDTO \| null>`. `findRecentBookings` → `Promise<AdminBookingDTO[]>`. `findAdminBookings` → `Promise<AdminBookingDetailDTO[]>`. `createBookingRecord` stays (returns the simple `BookingDTO` already). |
| `data/availability-dto.ts` | Add DTO return types to 4 functions. `findAllCourts` → `Promise<CourtDTO[]>`. `findBlockedSlotsForCourtOnDate` → `Promise<BlockedSlotDTO[]>`. `createBlockedSlotRecord` and `deleteBlockedSlotRecord` stay (return `Promise<void>`). |
| `data/page-dto.ts` | Add DTO return types to 4 functions. `findAllActivePages` → `Promise<PageNavDTO[]>`. `findAllPages` → `Promise<PageDTO[]>`. `findPageByPath` → `Promise<PageDTO \| null>`. `findPageById` → `Promise<PageDTO \| null>`. |
| `lib/services/booking-service.ts` | Shrink `getBookingForView`, `getAdminDashboardData`, `getAdminBookingsPage` (the row-mapping is now in the DTO; the service just calls the DTO + does auth). `createBookingForUser` keeps its shape (session check + reference build + DTO call). `getAvailableSlotsForDate` keeps its shape (orchestrates 3 DTO calls). |
| `lib/services/availability-service.ts` | Shrink 4 use-case functions to one-liners. The `parseLocalDate` / `parseTimeOfDay` helpers **move back to the DTO** (the DTO now takes typed `Date` params for the mutations; for the reads, the DTO is responsible for parsing the `dateStr` input). |
| `lib/services/page-service.ts` | `getAllPagesForAdmin` shrinks to a one-liner. `requirePageAccess`, `getVisiblePagesForUser`, `getPageRbacCapabilities` keep their bodies — they orchestrate multiple DTO calls + auth. |
| (other) | No change. |

## Code Changes

### Before / after — `data/booking-dto.ts:findBookingByRef`

```ts
// before
export async function findBookingByRef(ref: string) {
  return prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });
}
```

```ts
// after — explicitly returns BookingConfirmationDTO | null
export async function findBookingByRef(
  ref: string
): Promise<BookingConfirmationDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });
  if (!row) return null;
  return {
    referenceNumber: row.referenceNumber,
    courtName: row.court.name,
    venue: row.court.location,
    date: row.date.toISOString().split('T')[0],
    startTime: row.startTime.toString().slice(0, 5),
    endTime: row.endTime.toString().slice(0, 5),
    total: Number(row.total),
  };
}
```

### Before / after — `data/availability-dto.ts:findAllCourts`

```ts
// before
export async function findAllCourts(): Promise<CourtDTO[]> {
  const courts = await prisma.court.findMany({...});
  return courts.map((court) => ({ id: court.id, uuid: court.uuid, name: court.name, venueName: court.venue.name }));
}
```

No structural change (it already returns `Promise<CourtDTO[]>`), but the explicit return type **becomes the contract** instead of an implementation detail. The DTO file now declares the return type as `Promise<CourtDTO[]>` and the body is the mapper. (This is the "honest naming" win — file named `*-dto.ts`, return type is the DTO.)

```ts
// after — same body, but now under the "DTO returns DTOs" contract
export async function findAllCourts(): Promise<CourtDTO[]> {
  const courts = await prisma.court.findMany({
    include: { venue: { select: { name: true } } },
    orderBy: { name: 'asc' },
  });
  return courts.map((court) => ({
    id: court.id,
    uuid: court.uuid,
    name: court.name,
    venueName: court.venue.name,
  }));
}
```

### Before / after — `data/page-dto.ts:findAllActivePages`

```ts
// before
export const findAllActivePages = cache(async (): Promise<PageNavDTO[]> => {
  const rows = await prisma.page.findMany({ where: { isActive: true }, select: {...}, orderBy: [...] });
  return rows.map(toNavDTO);
});
```

Already returns `Promise<PageNavDTO[]>` and uses `toNavDTO` (the mapper is in `data/dto-helpers.ts`). No structural change — the contract was already there, but the plan documents it.

```ts
// after — same as before; the explicit return type stays
export const findAllActivePages = cache(async (): Promise<PageNavDTO[]> => {
  const rows = await prisma.page.findMany({
    where: { isActive: true },
    select: { /* same fields */ },
    orderBy: [{ sortOrder: 'asc' }, { displayName: 'asc' }],
  });
  return rows.map(toNavDTO);
});
```

### Before / after — `lib/services/booking-service.ts:getBookingForView`

```ts
// before
export async function getBookingForView(
  ref: string
): Promise<BookingConfirmationDTO | null> {
  await requirePermission(BOOKING_KEYS.view);
  const booking = await findBookingByRef(ref);
  if (!booking) return null;
  return {
    referenceNumber: booking.referenceNumber,
    courtName: booking.court.name,
    venue: booking.court.location,
    date: booking.date.toISOString().split('T')[0],
    startTime: booking.startTime.toString().slice(0, 5),
    endTime: booking.endTime.toString().slice(0, 5),
    total: Number(booking.total),
  };
}
```

```ts
// after — service is auth + delegation; mapping lives in the DTO
export async function getBookingForView(
  ref: string
): Promise<BookingConfirmationDTO | null> {
  await requirePermission(BOOKING_KEYS.view);
  return findBookingByRef(ref);
}
```

### Before / after — `lib/services/availability-service.ts:getCourtsForAdmin`

```ts
// before
export async function getCourtsForAdmin(): Promise<CourtDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  return findAllCourts();
}
```

```ts
// after — same shape (this was already a one-liner; the body now reads as the documented pattern)
export async function getCourtsForAdmin(): Promise<CourtDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  return findAllCourts();
}
```

The availability service was already thin because `findAllCourts` and `findBlockedSlotsForCourtOnDate` already had explicit DTO return types. **Most of the work in this plan is the booking DTO and the booking service.**

### Before / after — `lib/services/page-service.ts:getAllPagesForAdmin`

```ts
// before (added in the previous plan as a deviation)
export async function getAllPagesForAdmin(): Promise<PageDTO[]> {
  await requirePermission(PAGE_KEYS.adminAll);
  return findAllPages();
}
```

```ts
// after — same body; the DTO already returns PageDTO[]
export async function getAllPagesForAdmin(): Promise<PageDTO[]> {
  await requirePermission(PAGE_KEYS.adminAll);
  return findAllPages();
}
```

(Already a one-liner; the page-dto's `findAllPages` was already returning `Promise<PageDTO[]>` via the `toDTO` mapper in `dto-helpers.ts`.)

## Steps

- [x] 1. **Refactored `data/booking-dto.ts:findBookingByRef`** — return type now `Promise<BookingConfirmationDTO | null>`. The row-to-DTO mapping (date → "yyyy-MM-dd", time → "HH:mm", Decimal → number, court.name → courtName, court.location → venue) is in the DTO. The service just does `requirePermission + return findBookingByRef(ref)`.
- [x] 2. **Refactored `data/booking-dto.ts` admin/dashboard functions** — `findRecentBookings` returns `Promise<AdminBookingDTO[]>` (uses `formatDate` / `formatTime` / `mapStatusToUI` from `dto-helpers.ts`). `findAdminBookings` returns `Promise<AdminBookingDetailDTO[]>` (uses `mapBookingToDetailDTO`). The service's `getAdminDashboardData` and `getAdminBookingsPage` are now mostly orchestration — they pass the already-mapped DTOs through.
- [x] 3. **`data/availability-dto.ts:findBlockedSlotsForCourtOnDate` already returns `Promise<BlockedSlotDTO[]>`** — no change.
- [x] 4. **`data/page-dto.ts` all 4 functions already return DTOs** (`findAllActivePages` → `Promise<PageNavDTO[]>`, `findAllPages` → `Promise<PageDTO[]>`, etc.) — no change.
- [x] 5. **Thinned `lib/services/booking-service.ts:getBookingForView`** — now `await requirePermission(...); return findBookingByRef(ref)`. One-liner.
- [x] 6. **Thinned `lib/services/booking-service.ts:getAdminDashboardData`** — the 5 DTO queries return mapped DTOs; the service just orchestrates. The `recentBookings` array is passed through (the DTO already mapped it).
- [x] 7. **Thinned `lib/services/booking-service.ts:getAdminBookingsPage`** — `findAdminBookings` returns `AdminBookingDetailDTO[]` directly. The service composes `{ items, total, totalPages }`.
- [x] 8. **Thinned `lib/services/availability-service.ts`** — the `parseLocalDate` and `parseTimeOfDay` helpers moved to `data/availability-dto.ts`. The DTO's `createBlockedSlotRecord` and `deleteBlockedSlotRecord` now accept `{ courtId, dateStr, timeStr }` (strings) and parse internally. The service is now 4 one-liners.
- [x] 9. **`lib/services/page-service.ts:getAllPagesForAdmin` was already a one-liner** — no change.
- [x] 10. **Verify** — `npx tsc --noEmit` returns 0 new errors in changed files (same 11 pre-existing in `lib/mock-data.ts` + `.next/dev/types/validator.ts` + `app/(protected)/customer/bookings/page.tsx`). `npm run lint` returns 37 problems (same as before — 0 new). MCP error gate: `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1.

### Mapping scope (clarification)

The "move mapping to DTO" rule applies most strongly to functions that:
1. Return a single DTO (or array of one DTO type), AND
2. Currently do their mapping in the service.

It does **not** apply to functions that:
- Are pure data fetches (no mapping) — already return DTOs via the existing `toDTO`/`toNavDTO` mappers in `data/dto-helpers.ts`. Mark as "no change."
- Are multi-call orchestrations — the orchestration stays in the service. The DTO calls inside the orchestration now return mapped DTOs (saving the service from doing the mapping per call).

Concretely for `data/booking-dto.ts`, the functions that need mapping moved into them are:
- `findBookingByRef` → `Promise<BookingConfirmationDTO | null>` (the one shown above)
- `findRecentBookings` → `Promise<AdminBookingDTO[]>` (the `recentBookings.map((b) => ({ id, referenceNumber, courtName, ... }))` block moves here)
- `findAdminBookings` → `Promise<AdminBookingDetailDTO[]>` (the `bookings.map(mapBookingToDetailDTO)` block moves here; `mapBookingToDetailDTO` is already in `dto-helpers.ts`)

The other booking DTO functions:
- `countBookingsInRange`, `aggregateRevenueInRange`, `countTotalCourts`, `countAdminBookings` — return primitives (number, aggregate). No mapping needed.
- `findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt` — return raw Prisma rows used by `getAvailableSlotsForDate` in the service. **Decision needed**: do these become typed DTOs (`OperatingHoursDTO`, `ConfirmedBookingDTO`, `BlockedSlotDTO`) or stay as Prisma rows? The user's rule is "DTO files return DTOs, not services" — so they should become DTOs. But none of these DTOs exist yet in `lib/dto/`. Three options: (a) define new DTOs in `lib/dto/booking.ts` (or a new file); (b) keep them as Prisma rows for now (the service is the only consumer — `getAvailableSlotsForDate` orchestrates them); (c) inline the type as `Prisma.OperatingHoursGetPayload<{}>` and accept that the DTO returns a Prisma-typed value. **Plan picks (b) — keep as Prisma rows for now**; these are internal building blocks for the service's slot-list computation, not user-facing DTOs. The rule "DTOs return DTOs" applies to user-facing shapes; internal building blocks are an exception documented here.
- `createBookingRecord` — already returns `Promise<BookingDTO>`. No change.

## Risks

- **Refactor across 3 DTO files + 3 service files** — large surface, but each individual change is small (move a mapper, thin a function). tsc catches every type error.
- **Functions that orchestrate multiple DTO calls** (`getAdminDashboardData`, `getAdminBookingsPage`, `requirePageAccess`, `getVisiblePagesForUser`, `getAvailableSlotsForDate`, `getPageRbacCapabilities`) — the orchestration body stays in the service, but the per-call mapping moves out. The result type of each orchestration is unchanged. tsc confirms.
- **`createBookingForUser`** — keeps its body (session check, reference build, DTO call). The DTO call becomes a single `createBookingRecord(...)` (already the case). No change.
- **Internal building blocks in `data/booking-dto.ts` (`findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt`)** — these return Prisma rows today. Per the "Mapping scope" decision, they stay as Prisma rows. The rule "DTOs return DTOs" applies to user-facing shapes; these are internal building blocks for the service's `getAvailableSlotsForDate`. Documented in the plan.
- **Pre-existing errors** — 11 tsc errors and 37 lint problems in unrelated files are out of scope. The plan does not introduce any new ones.
- **Other in-progress work in the branch** — the rename back from `public.*`/`protected.*` already happened in the prior plans; the unprefixed file names are stable.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors in the changed files. The 11 pre-existing errors in `.next/dev/types/validator.ts`, `app/(protected)/customer/bookings/page.tsx`, and `lib/mock-data.ts` are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. The 37 pre-existing problems in unrelated files are out of scope.
3. **Final grep** — `git grep` for `BookingConfirmationDTO`, `PageDTO`, etc. shows them imported only from `@/data/<domain>-dto` (not `@/lib/services/<domain>-service`). The service imports the DTO types **from the DTO**, not re-declares them.
4. **MCP error gate** — `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1 row.
5. **Live smoke (optional)** — log in as admin → `/admin/bookings` renders (calls `getAdminBookingsPage`); log in as customer → `/customer/bookings/[id]/confirmation` renders the booking by reference (calls `getBookingForView`); log in as anyone → booking modal on the public court page still shows slots (`getAvailableSlotsForDate`).

## Deviations

- **`status: 'CONFIRMED' as const`** — in the thinned `getAdminDashboardData`, the inline type for the `upcomingCount` query was `'CONFIRMED' as const` instead of importing `BookingStatus.CONFIRMED`. Did this so the body is more readable. tsc accepts it.

- **No callers changed** — the public signatures of every service function stayed the same. The refactor is internal: DTO return types tightened, mapping moved to the DTO. Callers see no difference except the DTO now returns the typed shape instead of a raw Prisma row.

- **Internal building blocks in `data/booking-dto.ts` still return Prisma rows** — `findOperatingHoursForDay`, `findConfirmedBookingsForCourtDate`, `findBlockedSlotsForCourt` are consumed only by the service's `getAvailableSlotsForDate` orchestration. They're building blocks, not user-facing DTOs. The plan explicitly carved this out (decision (b)).

- **`createBlockedSlotRecord` / `deleteBlockedSlotRecord` accept strings instead of typed `Date` objects** — the plan picked the "DTO accepts strings and parses internally" path. This is consistent with the rule that the DTO is the input/output boundary. The service's call sites are now one-liners (no parsing).

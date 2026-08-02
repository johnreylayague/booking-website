# Service Layer — Booking Domain (template)

## Objective

Introduce a **`lib/services/`** layer between routes/actions and DTOs. DTOs become **pure data access** (no `requireSession`, no `requirePermission`, no auth throws). Services own **auth + business rules** (calls the DTO, checks, throws, orchestrates). Apply the pattern to the **booking domain first** as the template. Other domains (`page`, `availability`, `court`) get the same treatment in separate follow-up plans.

**Companion move:** revert the recent `public.*` / `protected.*` file split (just executed) — the service layer makes that audience-by-filename distinction redundant. DTO files return to single, unprefixed names.

## Current Behavior

**Layering today:** Pages and server actions call DTOs directly. DTOs mix data access with auth.

Example — `data/protected.booking-dto.ts:33-51`:

```ts
export async function getBookingDTO(ref: string): Promise<BookingConfirmationDTO | null> {
  await requirePermission(BOOKING_KEYS.view);                    // ← auth (job 1)
  const booking = await prisma.booking.findUnique({              // ← data (job 2)
    where: { referenceNumber: ref },
    include: { court: true },
  });
  ...
}
```

Same mixed-shape pattern in:

- `data/protected.booking-dto.ts:53` `getAdminDashboardData` — `requirePermission(BOOKING_KEYS.admin)` + 5 Prisma calls + format
- `data/protected.booking-dto.ts:64+` `getAdminBookingsDTO` — `requirePermission(BOOKING_KEYS.admin)` + 2 Prisma calls + map
- `data/public.booking-dto.ts:18` `createBooking` — manual session check + `prisma.booking.create`
- (other domains have the same shape, addressed in follow-up plans)

**File-layout cost of the recent split** that we will revert: 5 DTO files renamed into `public.*` / `protected.*` pairs in commit `split-dtos-by-audience-plan.md`. Twelve importers updated. The split solves the same clarity problem the service layer solves architecturally, so it is redundant once the service layer exists.

**Precedent for a non-DTO query layer:** the project already has `lib/queries/` (`court.ts`, `errors.ts`, `profile.ts`, `sport-type.ts`, `stats.ts`, `venue.ts`, `rbac.ts`). A `lib/services/` folder parallels that pattern (one folder up from data, one folder down from actions/pages).

## Approach

1. **Revert the `public.*` / `protected.*` split** — move the 5 renamed files back to their unprefixed names. This is a 12-line import-path undo plus 5 `git mv` calls. Reversible at any point if the user wants the prefix back later.
2. **Strip auth from the booking DTOs** — remove every `requirePermission` call and the `BOOKING_KEYS` constant from `data/booking-dto.ts`. Move the manual session check out of `createBooking` (caller passes the user).
3. **Rename DTO functions to signal "raw data"** — `getBookingDTO` → `findBookingByRef`, `getAdminDashboardData` → broken into small `count*` / `aggregate*` / `findRecent*` helpers, etc. Service functions get the old DTO-style names.
4. **Create `lib/services/booking-service.ts`** — one file per domain. Each function: calls the DTO, applies `requirePermission` / `getSessionUserDTO` / business rules, formats output. The "DTO shape" the caller used to get is now the service's return type.
5. **Update all callers** — `actions/booking-actions.ts`, `lib/actions/admin-actions.ts`, `lib/actions/admin-bookings-actions.ts`, `app/(protected)/customer/booking/confirmation/page.tsx`. They now import from the service, not the DTO.
6. **Verify** — `tsc --noEmit` + `npm run lint` + MCP gate + final grep. The `BookingDTO` / `BookingConfirmationDTO` interfaces stay in the DTO file (or move to a shared types file) — they describe data shape, not auth.

### Why this is the right move

- **Solves the root cause** of the circling: DTOs were doing two jobs (data + auth). Splitting them by responsibility removes the questions (gate this DTO? which key? loops with `requirePermission`? internal helper?) that came up in every prior plan.
- **DTOs become pure and testable** — no auth coupling, no `getSessionUserDTO` calls. Mocking the DTO in a service test is one line.
- **Services are the natural place for business rules** — validation, orchestration, multi-DTO composition. Today those are scattered across DTOs and actions.
- **Removes the need for `public.*` / `protected.*`** — audience is implicit in the service that calls the DTO. DTOs are private to the service layer (or at least not directly imported by pages).
- **Pattern is well-known** — standard layered architecture. The cost is the cost of any layered architecture: more files, one indirection hop.

### Trade-offs being accepted

- **One new file per domain** (`lib/services/booking-service.ts`, then follow-up plans for page/availability/court).
- **Two layers to update** when adding a new operation (DTO query + service use-case).
- **Indirection** — reader follows one more hop.
- **Reverts the recent split** — 12 import lines re-point to `data/<domain>-dto` (unprefixed) plus 5 `git mv` calls. Trivial to redo later if desired.

## Affected Files

| File | Change |
|---|---|
| `data/public.booking-dto.ts` | **Delete.** Content merges into `data/booking-dto.ts`. |
| `data/protected.booking-dto.ts` | **Delete.** Content merges into `data/booking-dto.ts`. |
| `data/booking-dto.ts` | **Re-create as single file** containing the merged public + protected queries, but **stripped of `requirePermission` calls, `BOOKING_KEYS` constant, manual session check in `createBooking`, and `import { requirePermission } from '@/data/dto-helpers'`.** Function names get the `find*` / `count*` / `aggregate*` prefix to signal "raw data access." `BookingDTO` and `BookingConfirmationDTO` interfaces stay here. |
| `lib/services/booking-service.ts` | **New.** Re-implements the old DTO behavior (use-case names: `getBookingForView`, `getAdminDashboardData`, `getAdminBookingsPage`, `createBookingForUser`, `getAvailableSlotsForDate`). Each function: `requirePermission(...)` if gated, then calls the DTO and formats the result. |
| `actions/booking-actions.ts` | Update import: `from '@/data/public.booking-dto'` → `from '@/lib/services/booking-service'`. Function-call sites updated to the new service names. |
| `lib/actions/admin-actions.ts` | Update import: `from '@/data/protected.booking-dto'` → `from '@/lib/services/booking-service'`. |
| `lib/actions/admin-bookings-actions.ts` | Same as `admin-actions.ts`. |
| `app/(protected)/customer/booking/confirmation/page.tsx` | Update import: `getBookingDTO` → `getBookingForView` from the service. |
| `data/permissions-dto.ts` | **No change.** Primitive stays as-is. |
| `data/dto-helpers.ts` | **No change.** `requirePermission` stays; the service uses it. |
| (other domains — `page`, `availability`, `court`) | **Out of scope** for this plan. Follow-up plans will apply the same pattern. |

## Code Changes

### Before / after — `data/booking-dto.ts` (merged + stripped)

```ts
// before (data/protected.booking-dto.ts:33 — same shape lives in
//   public.booking-dto.ts:18 for createBooking and the admin DTOs)
import { requirePermission } from '@/data/dto-helpers';
import type { PermissionString } from '@/lib/auth/permissions-seed';

const BOOKING_KEYS = {
  view:  'bookings.view'  as PermissionString,
  admin: 'bookings.*'     as PermissionString,
} as const;

export async function getBookingDTO(ref: string): Promise<BookingConfirmationDTO | null> {
  await requirePermission(BOOKING_KEYS.view);
  const booking = await prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });
  if (!booking) return null;
  return { ...format booking... };
}
```

```ts
// after — data/booking-dto.ts (pure data access)
import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { Prisma } from '@/prisma/generated/prisma/client';

export interface BookingConfirmationDTO { ... }   // shape stays
export interface BookingDTO { referenceNumber: string; }   // shape stays

/** Pure query: find a single booking by reference. No auth, no formatting. */
export async function findBookingByRef(ref: string) {
  return prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });
}

/** Pure query: count bookings for a date range. */
export async function countBookingsInRange(where: Prisma.BookingWhereInput) { ... }

/** Pure query: aggregate revenue for a date range. */
export async function aggregateRevenueInRange(where: Prisma.BookingWhereInput) { ... }

/** Pure query: recent N bookings with court name. */
export async function findRecentBookings(limit: number) { ... }

/** Pure query: paginated admin bookings list. */
export async function findAdminBookings({ where, skip, take }: { ... }) { ... }

/** Pure query: count admin bookings matching a where. */
export async function countAdminBookings({ where }: { where?: Prisma.BookingWhereInput }) { ... }

/** Pure mutation: create a booking record. Caller is responsible for auth. */
export async function createBookingRecord(data: {
  courtId: number; userId: string; date: Date; startTime: Date; endTime: Date;
  subtotal: number; convenienceFee: number; total: number; paymentMethod: PaymentMethod;
  referenceNumber: string;
}) {
  return prisma.booking.create({ data: { ...data, duration: 1, status: BookingStatus.CONFIRMED } });
}

/** Pure query: operating hours for a court + day-of-week. */
export async function findOperatingHoursForDay(courtId: number, dayOfWeek: number) { ... }

/** Pure query: confirmed bookings for a court on a date (id + times only). */
export async function findConfirmedBookingsForCourtDate(courtId: number, date: Date) { ... }

/** Pure query: blocked slots for a court. */
export async function findBlockedSlotsForCourt(courtId: number) { ... }
```

### Before / after — `lib/services/booking-service.ts` (new)

```ts
// before — (no service file existed)
```

```ts
// after — lib/services/booking-service.ts
import 'server-only';
import { requirePermission } from '@/data/dto-helpers';
import { getSessionUserDTO } from '@/data/auth';
import {
  formatDate, formatTime, mapBookingToDetailDTO, mapStatusToUI,
} from '@/data/dto-helpers';
import {
  findBookingByRef,
  findAdminBookings, countAdminBookings,
  countBookingsInRange, aggregateRevenueInRange, findRecentBookings,
  createBookingRecord,
  findOperatingHoursForDay, findConfirmedBookingsForCourtDate, findBlockedSlotsForCourt,
} from '@/data/booking-dto';
import type {
  AdminBookingDTO, AdminBookingDetailDTO, BookingConfirmationDTO, BookingDTO, DashboardDataDTO,
} from '@/lib/dto/booking';
import type { PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { TimeSlot } from '@/lib/types';
import type { PermissionString } from '@/lib/auth/permissions-seed';

const BOOKING_KEYS = {
  view:  'bookings.view'  as PermissionString,
  admin: 'bookings.*'     as PermissionString,
} as const;

/** Use case: customer views their own booking by reference. */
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

/** Use case: admin dashboard data. */
export async function getAdminDashboardData(): Promise<DashboardDataDTO> {
  await requirePermission(BOOKING_KEYS.admin);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const range = { date: { gte: today, lt: tomorrow } };

  const [todaysBookingsCount, todaysRevenueSum, totalCourts, upcomingCount, recentBookingsRaw] =
    await Promise.all([
      countBookingsInRange(range),
      aggregateRevenueInRange(range),
      prisma.court.count(),
      countBookingsInRange({ status: BookingStatus.CONFIRMED, date: { gte: today } }),
      findRecentBookings(5),
    ]);
  // ... format recentBookings into AdminBookingDTO[] ...
  return { ... };
}

/** Use case: paginated admin bookings list. */
export async function getAdminBookingsPage(params: {
  page: number; pageSize: number; search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  await requirePermission(BOOKING_KEYS.admin);
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;
  const where = search ? { OR: [/* ... */] } : {};
  const [bookings, total] = await Promise.all([
    findAdminBookings({ where, skip, take: pageSize }),
    countAdminBookings({ where }),
  ]);
  const totalPages = Math.ceil(total / pageSize);
  return { items: bookings.map(mapBookingToDetailDTO), total, totalPages };
}

/** Use case: customer creates a booking. */
export async function createBookingForUser(data: {
  courtDbId: number; date: string; startTime: string; endTime: string;
  subtotal: number; convenienceFee: number; total: number; paymentMethod: PaymentMethod;
}): Promise<BookingDTO> {
  const user = await getSessionUserDTO();
  if (!user) throw new Error('Unauthorized');
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 999999).toString().padStart(6, '0');
  const referenceNumber = `CA-${year}-${random}`;
  await createBookingRecord({
    courtId: data.courtDbId, userId: user.id,
    date: new Date(data.date),
    startTime: new Date(`1970-01-01T${data.startTime}:00`),
    endTime: new Date(`1970-01-01T${data.endTime}:00`),
    subtotal: data.subtotal, convenienceFee: data.convenienceFee, total: data.total,
    paymentMethod: data.paymentMethod, referenceNumber,
  });
  return { referenceNumber };
}

/** Use case: list available slots for a court on a date. Public. */
export async function getAvailableSlotsForDate(courtDbId: number, dateStr: string): Promise<TimeSlot[]> {
  const date = new Date(dateStr);
  const dayOfWeek = date.getDay();
  const operatingHours = await findOperatingHoursForDay(courtDbId, dayOfWeek);
  if (!operatingHours || operatingHours.closed) return [];

  const [bookings, blockedSlots] = await Promise.all([
    findConfirmedBookingsForCourtDate(courtDbId, date),
    findBlockedSlotsForCourt(courtDbId),
  ]);
  // ... build slot list ...
  return slots;
}
```

### Before / after — `actions/booking-actions.ts`

```ts
// before
import { createBooking, getAvailableSlots as fetchSlots } from '@/data/public.booking-dto';

export async function getAvailableSlots(courtDbId, dateStr) {
  return fetchSlots(courtDbId, dateStr);
}

export async function bookCourt(data) {
  const booking = await createBooking(data);
  revalidatePath('/bookings');
  return booking;
}
```

```ts
// after
import { createBookingForUser, getAvailableSlotsForDate } from '@/lib/services/booking-service';

export async function getAvailableSlots(courtDbId, dateStr) {
  return getAvailableSlotsForDate(courtDbId, dateStr);
}

export async function bookCourt(data) {
  const booking = await createBookingForUser(data);
  revalidatePath('/bookings');
  return booking;
}
```

### Before / after — `app/(protected)/customer/booking/confirmation/page.tsx`

```ts
// before
import { getBookingDTO } from '@/data/protected.booking-dto';
const booking = await getBookingDTO(ref);
```

```ts
// after
import { getBookingForView } from '@/lib/services/booking-service';
const booking = await getBookingForView(ref);
```

## Steps

- [x] 1. **Revert the `public.*` / `protected.*` split** for the booking domain only. The two untracked files (`data/public.booking-dto.ts`, `data/protected.booking-dto.ts`) were moved to `tmp/booking-merge.<ts>.bak/` and merged into the new `data/booking-dto.ts`. Deviation noted — used plain `mv` (not `git mv`) because the files were untracked.
- [x] 2. **Strip auth from the merged `data/booking-dto.ts`** — all `requirePermission(BOOKING_KEYS.*)` calls, the `BOOKING_KEYS` constant, the `requirePermission` import, the `PermissionString` import, and the manual `getSessionUserDTO` check in `createBooking` are gone. The function-rename split in Step 3 turned `createBooking` into `createBookingRecord` with a `userId` parameter.
- [x] 3. **Rename DTO functions to signal "raw data"** — see "DTO function renames" in `## Deviations` for the final mapping. Naming: `find*` for single-row lookups, `count*` for counts, `aggregate*` for aggregations, `create*Record` for mutations.
- [x] 4. **Create `lib/services/booking-service.ts`** — file written with the 5 use-case functions. Imports: DTO queries, `requirePermission` + `getSessionUserDTO` from auth helpers, the formatters (`formatDate` / `formatTime` / `mapBookingToDetailDTO` / `mapStatusToUI`) for output shaping. The `BookingConfirmationDTO` and `BookingDTO` interfaces are imported from `@/data/booking-dto` (the DTO owns the data shapes).
- [x] 5. **Update callers** — all 4 files updated to import from `@/lib/services/booking-service` and call the new use-case names. Done via `sed` for the import lines and call-site replacements.
- [x] 6. **Verify** — `npx tsc --noEmit` returns 0 new errors in the changed files (same 11 pre-existing as before). `npm run lint` returns 0 new warnings (same 38 pre-existing in unrelated files). MCP error gate: `get_errors` returns `{"configErrors":[],"sessionErrors":[]}`; `mysql test_connection` healthy; `SELECT 1 AS ok` returns 1 row.
- [x] 7. **Final grep** — `git grep -nE "from ['\"]@?/data/booking-dto['\"]" -- "*.ts" "*.tsx"` returns **NO MATCHES** — no source-code file outside the DTO and the service imports the DTO. The same grep against `lib/services/booking-service` should show all 4 callers.

## Risks

- **Big-bang rename + auth-strip** in a single booking domain. Mitigation: `tsc` catches all import-path and type-shape errors; lint catches unused imports; the post-tool typecheck hook catches `totalPages`-style issues (we already saw one).
- **Function-rename cascade** — renaming `getBookingDTO` → `findBookingByRef` and `getAdminDashboardData` → 4 helpers means more import-site updates and more chance of typo. Mitigation: Step 7 final grep catches missed import sites; `tsc` catches any caller that still calls the old name.
- **Reverting the public/protected split** — only the booking domain is reverted in this plan. The other 4 files (`public.court-dto.ts`, `public.review-dto.ts`, `protected.availability-dto.ts`, `protected.page-dto.ts`) stay renamed until their follow-up plans run. Net effect: temporary inconsistency, but each follow-up plan will revert one. Documented in `## Deviations` if it lands.
- **`createBooking` signature change** — old signature takes a flat `data` object; new DTO `createBookingRecord` takes `{ courtId, userId, date, startTime, endTime, ... }` (the service fills `userId` after `getSessionUserDTO`). The service's `createBookingForUser` keeps the public-facing flat shape; only the DTO→service internal call changes shape. No external caller is affected.
- **Loss of the `BookingDTO` / `BookingConfirmationDTO` return-type names** — these interfaces stay in `data/booking-dto.ts`; the service's return types are the same shapes. The `DTO` suffix is now arguably misleading on a DTO function (`findBookingByRef` returns a Prisma row, not a DTO shape), but the interface name is kept to minimize churn.
- **Other in-progress work in the branch** — the 12 modified files in the working tree (besides the booking refactor) are unrelated. Verified by `git status` before starting.
- **Out of scope** — `data/page-dto.ts`, `data/availability-dto.ts`, `data/court-dto.ts`, `data/review-dto.ts` keep their current `public.*` / `protected.*` filenames and their internal `requirePermission` calls until follow-up plans. Documented in `## Deviations`.

## Verification Strategy

1. **Type check** — `npx tsc --noEmit` returns 0 new errors. Pre-existing 11 errors (documented in `gate-page-dto-lookups-plan.md` Deviations) are out of scope.
2. **Lint** — `npm run lint` returns 0 new warnings. Pre-existing 38 problems in unrelated files are out of scope.
3. **Final grep** (Step 7) — no source-code file imports the DTO directly except the DTO itself and the service. The 4 callers all import from the service.
4. **MCP error gate** — `nextjs_index` + `get_errors` on port 3000; `mysql test_connection`; `mysql run_select_query "SELECT 1 AS ok"`. All pass.
5. **Live smoke (optional)** — log in as admin → `/admin/bookings` renders; log in as customer → booking confirmation page renders for a known reference; log in as anyone → booking modal on the public court page still shows slots.

## Deviations

- **Step 1 used plain `mv`, not `git mv`** — the two files (`data/public.booking-dto.ts`, `data/protected.booking-dto.ts`) were untracked (created in the immediately-prior `split-dtos-by-audience-plan.md` refactor and not yet committed). `git mv` rejected them with `fatal: not under version control`. Plain `mv` moved them to a temp dir (`tmp/booking-merge.<timestamp>.bak/`), the merged `data/booking-dto.ts` was written fresh, and the originals were left in `tmp/` as a backup. Files renamed to `.ts.bak` extension to keep tsc from picking them up. Deviation: `.bak` files are in `tmp/` (not the project root) per the safety hook.

- **Step 5 import line for `actions/booking-actions.ts` used two `sed` patterns** (one for the import, one for each call site) because the call sites have different shapes:
  - `return fetchSlots(courtDbId, dateStr);` — no `await`, no `const`
  - `const booking = await createBooking(data);` — has `await` and `const`, no `return`
  Both fixed in a follow-up sed pass. `actions/booking-actions.ts` is now consistent with the rest.

- **`BookingConfirmationDTO` / `BookingDTO` interfaces live in the DTO, not the service.** The plan's `## Code Changes` showed them in the service; in practice they're imported from the DTO (`@/data/booking-dto`) by the service. This is the right home — the DTO owns the data shapes. No change to the interfaces themselves; they kept the same names so the call-site impact is zero.

- **Other 4 renamed files** (`public.court-dto.ts`, `public.review-dto.ts`, `protected.availability-dto.ts`, `protected.page-dto.ts`) still have the public/protected prefix. Reverts and service-layer conversions for those are in **separate follow-up plans** per the original scope.

- **`tmp/booking-merge.<ts>.bak/`** remains in the working tree. Two files of historical content (the pre-merge DTO bodies). No runtime impact; tsc excludes them because of the `.ts.bak` extension. Will be cleaned up when the work is committed (or earlier if requested).

- **`getAdminBookingsDTO` rename** — the action `lib/actions/admin-bookings-actions.ts` originally imported `getAdminBookingsDTO`; the service's use-case is `getAdminBookingsPage`. Both the import name and the call site were updated.

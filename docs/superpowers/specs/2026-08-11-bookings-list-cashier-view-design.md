# Cashier Booking List Page — Design

**Date:** 2026-08-11
**Branch:** `20-booking-list`
**Task brief:** `docs/tasks/bookings-list-cashier-view.md`

## Goal

Give venue cashiers a single screen at `/booking/list` to monitor arrivals and on-site status for the day. From that screen they can check a customer in, mark them as a no-show (locking the row and forfeiting refund eligibility), and watch a live play-time countdown after check-in.

## Scope

In scope:

- New route group `app/(public-terminal)/booking/list/page.tsx` (placeholder path, see "Route placement").
- Date / status / search filters with URL-synced query params.
- Check-in action and No-show action.
- Live time-left countdown after check-in.
- Schema migration: extend `BookingStatus` enum, add `checkedInAt` column.

Out of scope (YAGNI):

- Cancel-booking from this view.
- Edit booking.
- Refund processing.
- Bulk actions.
- SSE / WebSocket for live multi-terminal sync.

## Route placement

The task brief mentions `/bookings/list`. The project's existing convention is `/admin/*`, `/staff/*`, `/customer/*` — each with its own login route and RBAC gate. The user explicitly asked for `app/(public-terminal)/booking/list` as a **placeholder** path outside the shared `(protected)` layout for now.

Implication: the page itself enforces role. It calls `requireAuth()` plus the `bookings.update` permission check inside the service layer. When the route graduates to a real `staff/*` location, the role gate moves to the shared layout and the page-level check is removed.

## Data model

### Prisma schema changes (`prisma/schema.prisma`)

```prisma
enum BookingStatus {
  CONFIRMED
  CHECKED_IN   // new — cashier scanned the customer in
  NO_SHOW      // new — cashier marked absent; payment non-refundable
  CANCELLED
  COMPLETED
  REFUNDED
}

model Booking {
  // ... existing fields ...
  checkedInAt   DateTime?   // new — timestamp of check-in; null until scanned
  // ...
}
```

Both changes are non-breaking. `checkedInAt` defaults to NULL; existing rows keep their existing `BookingStatus` value.

### Refund lock

"Payment marked non-refundable after no-show" is **derived**, not stored. Any code needing to check refund eligibility inspects `booking.status === NO_SHOW`. No new column.

### Status type alias

```ts
// lib/dto/booking.ts — additions
import { BookingStatus } from '@/prisma/generated/prisma/enums';

/**
 * UI-level row status. Mirrors BookingStatus 1:1 except for `upcoming`,
 * which is a derived state (CONFIRMED + startAt still in the future).
 * Stored as BookingStatus.CONFIRMED in the DB; resolved at the DTO layer.
 */
export type CashierRowStatus = BookingStatus | 'upcoming';
```

## DTO layer (`data/booking-dto.ts`)

New functions:

```ts
findCashierBookingsForDate(params: {
  date: Date;
  search?: string;
  statuses: BookingStatus[];
  skip: number;
  take: number;
}): Promise<{ items: CashierBookingRowDTO[]; total: number }>;

countCashierBookingsForDate(params: {
  date: Date;
  search?: string;
  statuses: BookingStatus[];
}): Promise<number>;

findCashierBookingByRef(referenceNumber: string): Promise<CashierBookingRowDTO | null>;

markBookingCheckedIn(referenceNumber: string): Promise<CashierBookingRowDTO>;
markBookingNoShow(referenceNumber: string): Promise<CashierBookingRowDTO>;
```

New DTO:

```ts
export interface CashierBookingRowDTO {
  id: string;
  referenceNumber: string;
  date: string;            // yyyy-MM-dd
  startTime: string;       // HH:mm
  endTime: string;         // HH:mm
  duration: number;        // hours
  customerName: string;
  customerPhone: string | null;
  customerEmail: string;
  courtName: string;
  courtVenue: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod | null;
  status: BookingStatus;       // raw Prisma enum
  rowStatus: CashierRowStatus; // derived UI state for badge + filter
  checkedInAt: string | null;  // ISO; null if not checked in
  startAt: string;             // ISO — date+T+startTime, for time-left math + gate
  endAt: string;               // ISO — date+T+endTime, for the gate
}

function toRowStatus(b: { status: BookingStatus; startAt: Date }): CashierRowStatus {
  if (b.status === BookingStatus.CONFIRMED && b.startAt > new Date()) {
    return 'upcoming';
  }
  return b.status as CashierRowStatus;
}
```

## Service layer (`services/booking-service.ts`)

Re-uses `bookings.view` and `bookings.update` permission keys.

```ts
const CASHIER_KEYS = {
  view: 'bookings.view' as PermissionString,
  checkIn: 'bookings.update' as PermissionString,
} as const;

export async function getCashierBookingsPage(params: {
  date: string;
  search?: string;
  status: CashierRowStatus | 'all';
  page: number;
  pageSize: number;
}): Promise<{ items: CashierBookingRowDTO[]; total: number; totalPages: number }>;

export async function checkInBooking(input: {
  userId: string;
  referenceNumber: string;
}): Promise<CashierBookingRowDTO>;

export async function markNoShow(input: {
  userId: string;
  referenceNumber: string;
}): Promise<CashierBookingRowDTO>;
```

Validation gates (throw `ForbiddenError` on failure):

| Operation | Pre-conditions |
|---|---|
| `checkInBooking` | `status === CONFIRMED`, `now >= startAt`, `now < endAt` |
| `markNoShow`    | `status === CONFIRMED` (only confirmed bookings can be marked no-show) |

Status filter translation (UI → DTO where clause):

| `CashierRowStatus \| 'all'` | `statuses` arg | extra where clause |
|---|---|---|
| `'all'` | (omit) | — |
| `'upcoming'` | `[BookingStatus.CONFIRMED]` | `startAt > now` |
| `BookingStatus.CHECKED_IN` | `[BookingStatus.CHECKED_IN]` | — |
| `BookingStatus.NO_SHOW` | `[BookingStatus.NO_SHOW]` | — |
| `BookingStatus.CANCELLED` | `[BookingStatus.CANCELLED]` | — |
| `BookingStatus.COMPLETED` | `[BookingStatus.COMPLETED]` | — |
| `BookingStatus.REFUNDED` | `[BookingStatus.REFUNDED]` | — |

`startAt` / `endAt` ISO strings are constructed from `date + startTime/endTime` interpreted in the venue TZ (PHT, UTC+8). Stored on the row as plain ISO strings; the countdown component and gate logic operate on `Date.getTime()` differences.

## Server actions (`actions/cashier-booking-actions.ts`)

Three actions, all returning `ActionResult` discriminated union (matches the recent court-actions refactor):

- `getCashierBookingsAction(params)` — read; returns paginated `CashierBookingRowDTO[]`.
- `checkInBookingAction({ referenceNumber })` — write; success triggers `revalidatePath('/booking/list')`.
- `markBookingNoShowAction({ referenceNumber })` — write; success triggers `revalidatePath('/booking/list')`.

Action names match the service-layer counterparts (`checkInBooking` / `markNoShow`) with the `Action` suffix to distinguish the boundary.

Error mapping inside each write action:

| Caught | ActionResult branch |
|---|---|
| `UnauthorizedError` | `UNAUTHORIZED` → redirect to staff login |
| `ForbiddenError`    | `FORBIDDEN` → `showFormError(error.message)` |
| any other           | `UNEXPECTED` → `showFormError('An error occurred. Please try again.')` |

## Page + components

```
app/(public-terminal)/booking/
└── list/
    ├── page.tsx
    ├── loading.tsx
    └── _components/
        ├── cashier-bookings-filters.tsx
        ├── cashier-bookings-table.tsx
        ├── cashier-bookings-pagination.tsx
        ├── cashier-bookings-table-skeleton.tsx
        ├── check-in-button.tsx
        ├── no-show-button.tsx
        └── time-left-cell.tsx
```

### `page.tsx` (server component)

Reads `searchParams`: `date`, `page`, `pageSize`, `search`, `status`. Defaults: `date = today in venue TZ`, `status = 'all'`, `pageSize = 20`. Calls `getCashierBookingsAction(...)`, renders filter bar + table + pagination. Mirrors the rhythm of `app/(protected)/admin/bookings/page.tsx`.

### `cashier-bookings-filters.tsx` (client)

Three URL-synced controls:

- Date input (`<Input type="date">`), defaults to today.
- Search input, debounced via `useDebounce`; mirrors the StrictMode-safe pattern in `admin/bookings/_components/bookings-search.tsx`.
- Status `<Select>`, options sourced from `BookingStatus` (no hardcoded strings):

```ts
const STATUS_OPTIONS: { value: CashierStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },                 // derived
  { value: BookingStatus.CHECKED_IN,  label: 'Checked In' },
  { value: BookingStatus.NO_SHOW,     label: 'No Show' },
  { value: BookingStatus.CANCELLED,   label: 'Cancelled' },
  { value: BookingStatus.COMPLETED,   label: 'Completed' },
  { value: BookingStatus.REFUNDED,    label: 'Refunded' },
];
```

### `cashier-bookings-table.tsx`

Renders the 11 task-brief columns: reference, date, time, slot(s) occupied, customer name, contact, email, court, hours, amount, payment, status. Action cell switches on `BookingStatus`:

| status | Cell content |
|---|---|
| `CONFIRMED` | `<CheckInButton>` + `<NoShowButton>` |
| `CHECKED_IN` | `<TimeLeftCell>` |
| `NO_SHOW` | `<Badge variant="destructive">No Show · Locked</Badge>` (terminal + non-refundable) |
| `CANCELLED` | `<Badge variant="secondary">Cancelled</Badge>` (customer's prior action) |
| `REFUNDED` | `<Badge variant="secondary">Refunded</Badge>` (terminal) |
| `COMPLETED` | `<Badge variant="secondary">Completed</Badge>` |

None of the terminal-state rows expose buttons — the cashier cannot re-open or re-act on them. The badge text is the actual status; "Locked" only appends to NO_SHOW per the task brief's wording.

### `check-in-button.tsx` (client)

- `disabled = now < startAt || now >= endAt || status !== CONFIRMED` re-evaluated each render.
- On click → `checkInBookingAction({ referenceNumber })` inside `useTransition`.
- Maps result to `showSuccessToast` / `showFormError`.

### `no-show-button.tsx` (client)

Opens shadcn `AlertDialog` ("Mark as No Show? This locks the row and makes payment non-refundable."). On confirm → `markBookingNoShowAction`. Disabled when `status !== CONFIRMED`.

### `time-left-cell.tsx` (client)

The only client component that ticks.

```tsx
'use client';
export function TimeLeftCell({ endAt, checkedInAt }: { endAt: string; checkedInAt: string }) {
  const compute = () => Math.max(0, new Date(endAt).getTime() - Date.now());
  const [msLeft, setMsLeft] = useState(compute);
  useEffect(() => {
    const id = setInterval(() => setMsLeft(compute()), 1000);
    return () => clearInterval(id);
  }, [endAt]);
  const m = Math.floor(msLeft / 60_000);
  const s = Math.floor((msLeft % 60_000) / 1_000);
  return <span className="font-mono text-sm">{m}:{s.toString().padStart(2, '0')}</span>;
}
```

After check-in the countdown reads `endAt - max(now, checkedInAt)` is implicitly handled — `endAt` is the wall-clock end of the play window, and the cashier checked the customer in somewhere between `startAt` and `endAt`. Displaying `endAt - now` is correct.

### `cashier-bookings-pagination.tsx`

Pattern copied from `app/(protected)/admin/_components/pagination/data-table-pagination.tsx`.

## Refresh strategy

- `revalidatePath('/booking/list')` after every successful check-in / no-show — matches the pattern in `actions/booking-actions.ts:64`.
- The countdown is client-side only (`setInterval` 1s); no server polling.
- Cashier leaves the tab → countdown pauses. Returns → re-mount recomputes from `endAt`. Accurate.

No polling, no SSE. New bookings made on a different terminal only appear when the cashier reloads or completes an action.

## Testing strategy

### Vitest (server, unit-ish)

In `data/booking-dto.ts` and `services/booking-service.ts`:

- Check-in: success path, before `startAt`, after `endAt`, on non-CONFIRMED.
- No-show: success path, on non-CONFIRMED.
- `rowStatus` mapping: `upcoming` vs `CONFIRMED`.
- Filter by `CHECKED_IN` only.
- Filter by `upcoming` only.
- Date filter: inclusive single-day bounds.
- Search: by reference, by name, by phone (case-insensitive).

### Playwright (E2E)

Dispatched to `qa-engineer`. Suite under `tests/cashier/`. Cases:

- Empty day.
- Default date is today.
- Date filter narrows results.
- Search by reference.
- Search by name (case-insensitive).
- Status filter combinations.
- Check-in disabled before `startAt`.
- Check-in success — countdown starts.
- No-show confirm flow — row locks.
- Action → page reflects new state without manual reload.
- Pagination across seeded page-2.
- Filter reset (clear search, date, status).

### Seed fixture

Bookings across the matrix: CONFIRMED future, CONFIRMED past-start-not-ended, CHECKED_IN, NO_SHOW, CANCELLED, REFUNDED, COMPLETED. Spread across two dates so the date filter is exercised. Provided by `qa-engineer` via the MySQL MCP.

## Implementation strategy

`/sub-agent` dispatches `function-author` for code and `qa-engineer` for Playwright.

| Task | Sub-agent |
|---|---|
| Prisma migration | `function-author` |
| DTO + service layer | `function-author` |
| Server actions | `function-author` |
| Page + components | `function-author` |
| Vitest unit tests | `function-author` |
| Seed fixture | `qa-engineer` |
| Playwright E2E | `qa-engineer` |
| Lint + build verification | `function-author` |
| Smoke-test on dev server | `qa-engineer` |

Sequencing: Playwright waits for the page to exist. Vitest unit tests can run in parallel with Playwright work.

## Acceptance criteria mapping

| Criterion | Where satisfied |
|---|---|
| Cashier role navigates to page; non-cashier redirected | `requireAuth()` + `bookings.update` check in service |
| 11 columns render | `cashier-bookings-table.tsx` column list |
| Date filter (any past/future date), defaults to today | `cashier-bookings-filters.tsx` date input + default |
| Search by customer name or reference (case-insensitive, debounced) | Filter component + DTO `where` clause |
| Status filter: All / Upcoming / Checked In / No Show / Cancelled / Completed / Refunded | `STATUS_OPTIONS` array |
| Check-in disabled before `startAt` and after `endAt` | Service validation + button `disabled` prop |
| Successful check-in shows Checked-In badge and starts countdown | `markBookingCheckedIn` + `<TimeLeftCell>` |
| No-show sets status, locks row, payment non-refundable | `markBookingNoShow` + derived refund eligibility |
| Page auto-refreshes after every action | `revalidatePath` after success |

## Risks + open questions

- **`(public-terminal)` route group** is a placeholder. If a `staff` layout is added before this lands, the page moves to `app/(protected)/staff/booking/list` and the in-page role check becomes the shared `requirePageAccess` gate. Migration cost is small (one file move + permission key).
- **Venue timezone** is currently a constant (`UTC+8` PHT). If the project later needs multi-venue support, this becomes a settings table lookup.
- **Multi-terminal races** on the same booking: the second terminal's check-in fails with `ForbiddenError('Already checked in')` because the row's status changed. Acceptable behavior; the row reflects the first terminal's action.

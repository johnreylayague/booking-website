# Cashier POS Operating Hours Enforcement — Design Spec

**Date:** 2026-08-12
**Worktree:** `20-auth-add-user-type-admincustomer-role`
**Scope:** Make `/cashier/pos` follow operating hours end-to-end (server enforcement + UI fixes).

## Context

The cashier POS at `/cashier/pos` partially enforces operating hours. The DTO at `data/cashier-booking-dto.ts:60` already filters out courts that are closed today, and the time-slot picker at `app/(protected)/cashier/pos/_components/time-slot-picker.tsx:147` hides slots outside `[openHour, closeHour)`. But three gaps remain:

1. **Server write path has no operating-hours check.** `actions/cashier-booking-actions.ts:160-329` `createCashierBooking` only enforces "today only" (L174–181) and overlap with existing bookings (L207–225). A crafted request with `startTime: 03:00` against a 06:00–22:00 court succeeds today.
2. **UI does not distinguish "closed today" from "outside hours right now".** `court-grid.tsx:deriveStatus` (`app/(protected)/cashier/pos/_components/court-grid.tsx:9-46`) returns `maintenance` only when `closed === true` or the snapshot excluded the court; a court whose 06:00–22:00 window hasn't opened yet still reads `available` and is clickable.
3. **Past hours are not disabled in the picker.** `time-slot-picker.tsx:68-127` `SlotButton` only blocks `isBooked` or `isBlocked` hours — at 14:00 UTC the cashier can still click 09:00.
4. **The page never tells the cashier what hours are open.** `time-slot-picker.tsx:175-181` says "Click consecutive hours to build a booking range" but never shows the range.

**Goal:** Make `/cashier/pos` follow operating hours end-to-end — server rejects out-of-hours writes, UI surfaces the window, blocks invalid clicks, and disables past hours.

## Decisions (with user)

- **Scope:** Full — server enforcement + UI fixes.
- **Error variant:** New `OUT_OF_HOURS` variant on `ActionResult`. Do not reuse `VALIDATION` (which is for Zod field errors consumed by RHF via `setError`). Out-of-hours is a business-rule failure with no field-level error and a distinct UI affordance (toast, not `setError`).
- **Timezone:** UTC, matching the existing cashier convention (`getUTCDay()`, `getUTCHours()` on `time-slot-picker.tsx:147`, `court-grid.tsx:19-39`, `data/cashier-booking-dto.ts:56`). The latent UTC/local split between cashier and customer flows is **out of scope**.

## Architecture

Three layers cooperate:

```
                    ┌──────────────────────────────────────────┐
   Server (action)  │  createCashierBooking                    │
                    │  → calls getOperatingHoursForUtcDay()    │
                    │  → returns ActionResult.OUT_OF_HOURS     │
                    └───────────────┬──────────────────────────┘
                                    │
                    ┌───────────────▼──────────────────────────┐
   Domain helper    │  lib/operating-hours.ts                  │
                    │  - OperatingHoursWindow type             │
                    │  - getOperatingHoursForUtcDay()          │
                    │  - isWithinOperatingHours()              │
                    │  - isPastHour()                          │
                    └───────────────┬──────────────────────────┘
                                    │
                    ┌───────────────▼──────────────────────────┐
   UI               │  CashierDashboardClient                  │
                    │  - Past hours: disabled in TimeSlotPicker│
                    │  - Picker header: shows open–close range │
                    │  - Banner: "all courts currently closed" │
                    │  - OUT_OF_HOURS → toast + clear selection│
                    └──────────────────────────────────────────┘
```

**Data flow** (a single booking attempt):

```
[Cashier clicks Confirm]
  └─ CashierDashboardClient.handleConfirm()           [cashier-dashboard-client.tsx:161]
       └─ createCashierBooking(input)                 [cashier-booking-actions.ts:160]
            ├─ todayStr check                         [L174]
            ├─ $transaction {
            │     ├─ court lookup                     [L184]
            │     ├─ profile lookup                   [L192]
            │     ├─ *** NEW: operating-hours guard *** [L200-218]
            │     │     ├─ getOperatingHoursForUtcDay(court.id, dayOfWeek)
            │     │     ├─ isWithinOperatingHours(oh, startH, endH)
            │     │     └─ past-hour check (startH < nowUtcHour)
            │     ├─ overlap scan                     [L228]
            │     ├─ reference sequence               [L249]
            │     ├─ insufficient-cash check          [L267]
            │     └─ booking.create                   [L274]
            │   }
            ├─ if (OUT_OF_HOURS) → OUT_OF_HOURS branch [L297]
            └─ on P2002 → idempotency replay (existing) [L331]
       └─ client: showErrorToast(msg) + setSelectedHours([])
```

## Components

### New: `lib/operating-hours.ts`

Three small exports. Domain logic, not DTO plumbing. Lives in `lib/`.

```ts
import 'server-only';
import { prisma } from '@/lib/prisma';

export type OperatingHoursWindow = {
  closed: boolean;
  openHour: number;   // UTC 0..23 (inclusive)
  closeHour: number;  // UTC 0..23 (exclusive)
};

export async function getOperatingHoursForUtcDay(
  courtId: number,
  utcDayOfWeek: number
): Promise<OperatingHoursWindow | null>;

export function isWithinOperatingHours(
  oh: OperatingHoursWindow,
  startHour: number,
  endHour: number
): boolean;

export function isPastHour(hour: number, nowUtcHour: number): boolean;
```

Existing `data/booking-dto.ts:166-180` `findOperatingHoursForDay` is similar but uses local-TZ and is consumed only by the customer path. Keep both.

### Modified: `lib/utils/action-result.ts`

Add `OUT_OF_HOURS: 'out_of_hours'` to the `ActionResult` const (L11–18).

### Modified: `lib/schemas/cashier-booking-schema.ts`

Extend `CreateCashierBookingResult` (L61–65) with a new variant:

```ts
| { type: typeof ActionResult.OUT_OF_HOURS; message: string }
```

### Modified: `actions/cashier-booking-actions.ts`

Insert the operating-hours guard inside the transaction, after the court/profile lookup (L184–198) and before the overlap scan (L207). Bind `oh`, `startH`, `endH`, `nowUtcHour` outside the transaction closure so the post-transaction branch can read them.

Extend the outer `if/else` chain at L277–297 with a new `OUT_OF_HOURS` branch that produces one of four messages:

- `!oh` → `"No operating hours are configured for this court today."`
- `oh.closed` → `"This court is closed today."`
- `startH < nowUtcHour` → `"Cannot book hours that have already passed."`
- otherwise → `"Bookings must be within operating hours (HH:00–HH:00)."`

### Modified: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx`

- Add a memoized `pastHours: Set<number>` derived from `new Date().getUTCHours()`.
- Pass `pastHours={pastHours}` to `<TimeSlotPicker>`.
- Add `allClosedNow` memo for the banner condition.
- Extend the result branch (L188–209) to handle `OUT_OF_HOURS` — toast + clear `selectedHours` + `router.refresh()`.

### Modified: `app/(protected)/cashier/pos/_components/time-slot-picker.tsx`

- Extend `Props` (L12–21) with `pastHours?: Set<number>`.
- Extend `SlotButton` (L68–127) with `isPast` prop; include it in `isDisabled`; add a "Past" tooltip wrap similar to the Blocked one.
- Replace the subtitle (L175–181) to show the open–close range: `"Open today HH:00 – HH:00 · click consecutive hours to build a booking range."`

### Modified: `app/(protected)/cashier/pos/_components/court-grid.tsx`

In `deriveStatus` (L9–46), after the existing `closed` check (L17), add:

```ts
const nowHour = now.getUTCHours();
if (!oh.closed && (nowHour < open || nowHour >= close)) return 'maintenance';
```

The existing `aria-disabled` and tooltip ("Court is not available today.") already handle the rendered state.

## Error Handling

| Condition | Server branch | Client affordance |
|---|---|---|
| Court has no `OperatingHours` row for today | `OUT_OF_HOURS` | Toast: "No operating hours are configured for this court today." |
| Court is `closed: true` today | `OUT_OF_HOURS` | Toast: "This court is closed today." Court card already shows "Maintenance". |
| Selected range outside `[openHour, closeHour)` | `OUT_OF_HOURS` | Toast: "Bookings must be within operating hours (HH:00–HH:00)." |
| Selected start hour < current UTC hour | `OUT_OF_HOURS` | Toast: "Cannot book hours that have already passed." Hour button disabled in picker. |

Idempotency replay (existing P2002 handling at L309–325) returns `SUCCESS` without re-checking hours. Acceptable: a successful prior write remains valid even if admin closes the court in the interval. A new submit will then return `OUT_OF_HOURS`.

## Out of scope

- `actions/booking-actions.ts:31-88` `bookCourt` — customer write path; same gap exists but is its own task.
- UTC/local TZ split between cashier and customer flows.
- `findOperatingHoursForDay` in `data/booking-dto.ts:166-180` — leave as-is.
- `PERIODS` array in `time-slot-picker.tsx:62-66` (hard-coded morning/afternoon/evening hours) — defer until a court has non-default hours.
- Seed and `ensureOperatingHoursInvariant` — leave as-is.
- Picker auto-refresh past the hour mark (cashier session can stale; `router.refresh()` after each booking covers the common case).

## Implementation

Dispatch the implementation to the `function-author` agent. It writes server actions, schemas, helpers, and React components per project contracts.

**In this session:**

- Run `npm run lint` and `npm run build` to validate.
- Do **not** run Playwright tests — the user will run them.
- No commits unless asked.

## Verification

### Manual scenarios (run `npm run dev`, sign in as cashier)

1. **Closed today** — Edit one court's `OperatingHours` row to `closed=true` for today. Court card shows "Maintenance" / tooltip. Server check rejects with `"This court is closed today."` if the request is bypassed.
2. **Before opening** — Pick a court whose `openTime` is later today. At a time before open, the card shows "Maintenance" and picker is hidden. Server rejects with the range message.
3. **Past hours** — At 14:00 UTC, the picker disables 06:00–13:00 with a "Past" tooltip. Server rejects with `"Cannot book hours that have already passed."`.
4. **Idempotency** — Submit twice in quick succession; second submit returns `SUCCESS` (existing replay path).
5. **All closed** — Set all courts' today row to `closed=true`. The page renders the empty banner.
6. **Operating-hours display** — Picker header reads "Open today 06:00 – 22:00 · click consecutive hours…".

### Commands

- `npm run lint` — no new lint-relevant patterns.
- `npm run build` — TypeScript will catch any discriminated-union missites on the new variant.
- Playwright (`npx playwright test tests/cashier-booking.spec.ts`) — run by the user, not by this session.

### Regression risks

- **TZ split (latent, out of scope):** cashier uses UTC, customer uses local — PHT=UTC+8 means 02:00 PHT Monday reads as Sunday. Don't fix here.

## Implementation Update: Slot-Based Operating Hours (2026-08-13)

On 2026-08-13, the `openTime`/`closeTime` `Date` columns were replaced with a child `OperatingHourSlot` table (`hour INT 0..23`). The following changes were made to align with this spec:

### Schema
- `operating_hours.openTime` / `closeTime` dropped
- New `operating_hours_slot(id, operatingHoursId, hour)` table added
- FK: `operatingHoursId → operating_hours.id` with `ON DELETE CASCADE`

### Data model
- `OperatingHoursDTO.hours: number[]` replaces `openTime`/`closeTime`
- `CourtForClient.operatingHours[].availableHours: number[]` — sorted PHT hours
- `OperatingHoursWindow { closed, availableHours }` in `lib/operating-hours-server.ts`

### Components updated
| File | Change |
|------|--------|
| `time-slot-picker.tsx` | `openHour`/`closeHour` props → `availableHours: number[]` |
| `court-grid.tsx` | `deriveStatus` uses `Set(availableHours).has(nowHour)` |
| `cashier-dashboard-client.tsx` | `allClosedNow` uses `Set` membership |
| `cashier-booking-dto.ts` | Query includes `slots`, maps to `availableHours` |
| `court-dto.ts`, `lib/queries/court.ts` | Slots included in queries, `openTime`/`closeTime` derived from slot range |
| `data/booking-dto.ts` | `findOperatingHoursForDay` includes slots, derives `openTime`/`closeTime` for backwards compat |

### Server guard (already aligned)
- `getAvailableHoursForPhtDay` (server-only) + `isWithinOperatingHours` (Set-based) already use slot arrays.

### Default seed
- `prisma/seed.ts` calls `ensureOperatingHoursInvariant(prisma)` then `seedOperatingHourSlots(prisma)` (both outside main transaction)
- 17 default slots (hours 6–22) per `OperatingHours` row
- **Picker stale `nowUtcHour`:** the picker won't refresh mid-session if the cashier sits on the page past the hour mark. A `router.refresh()` after each booking covers the common case; for a 24h-terminal scenario, a future ticket can add a periodic interval.
- **Period buckets hard-coded** (`time-slot-picker.tsx:62-66`): venues with non-default hours (e.g. open 04:00) get clipped. Defer until a court has non-default hours.
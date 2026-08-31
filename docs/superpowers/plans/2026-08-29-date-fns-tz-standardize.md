# Plan: Standardize date handling on `date-fns/tz` + `date-fns`

## Context

The codebase already imports `TZDate` from `@date-fns/tz` and `format`/`parseISO` from `date-fns`, and `utils/date-format.ts` wraps both behind PHT-aware helpers (`phtMidnight`, `nowPht`, `todayYmdPht`, `formatYmdPht`, `nowHmsPht`, `formatPhtDate`, `formatPhtTime`).

Despite that, several files still call raw `new Date(...)` for display, "now", and PHT arithmetic. The goal is to route all of these through `TZDate`/`date-fns` (directly or via the existing helpers) so the project has one consistent approach to PHT dates.

**Critical constraint:** the DB-layer pattern `new Date(\`${ymd}T00:00:00.000Z\`)`is **intentional**. Comments in`data/cashier-booking-dto.ts:77-79`and`data/booking-dto.ts:795-797`explicitly warn that`phtMidnight()`would shift the stored date by one day under non-UTC server timezones because`@db.Date`columns store the literal PHT day. **Do not swap these for`phtMidnight`.** They are already aligned with the project's timezone policy.

## Reused helpers (from `utils/date-format.ts`)

- `phtMidnight(ymd)` → `TZDate(ymd + 'T00:00:00', TIME_ZONE)` — for PHT-midnight **interpretations**, not DB writes.
- `nowPht()` → `TZDate.tz(TIME_ZONE)` — current instant anchored in PHT.
- `todayYmdPht()` → `format(TZDate.tz(TIME_ZONE), 'yyyy-MM-dd')`.
- `formatYmdPht(d)` → `format(new TZDate(d.getTime(), TIME_ZONE), 'yyyy-MM-dd')`.
- `formatPhtDate(d)` → `Intl.DateTimeFormat` (Asia/Manila) — full date string.
- `formatPhtTime(d)` → `Intl.DateTimeFormat` (Asia/Manila) — wall-clock time.

## Batches

### Batch 1 — Component display formatters (low risk)

Replace `format(new Date(booking.date), 'pattern')` patterns with `formatPhtDate(...)`. The DB column is `@db.Date` serialized as `yyyy-MM-dd`, which `new Date(string)` parses as UTC midnight — same calendar day in PHT, so behavior is preserved.

Files:

- `app/(protected)/admin/bookings/bookings-table.tsx` (lines 62, 102, 178)
- `app/(protected)/admin/page.tsx` (lines 66, 113)
- `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx` (line 89)
- `app/(protected)/cashier/revenue/_components/revenue-client.tsx` (line 95)
- `app/(protected)/customer/_components/next-booking-card.tsx` (line 58)

Use `formatPhtDate` for the human-readable shapes so the formatter pins locale + timezone identically to the rest of the app.

### Batch 2 — "Now / today" calls

Replace raw `new Date()` when used as a PHT "today/now" anchor with `nowPht()` or `todayYmdPht()`.

Files:

- `data/cashier-booking-dto.ts` (line 57) — `new Date()` for `getDayOfWeekPht(now)`. Replace with `nowPht()`.
- `app/(public)/courts/[id]/_components/booking-panel-client.tsx` (line 251) — `const today = new Date()` in PHT context. Replace with `nowPht()`.
- `services/booking-service.ts` (lines 145, 147) — confirm whether these are PHT "today/tomorrow" or generic timestamps before swapping. If generic, leave alone.

### Batch 3 — `utils/operating-hours-pht.ts`

The current implementation uses manual UTC+8 arithmetic and a `toLocaleString` trick. Rewrite using `TZDate` so the helper reads naturally.

- `getCurrentPhtHour()` → `nowPht().getUTCHours()`. `TZDate` anchored at `Asia/Manila` carries the PHT hour in its UTC fields (same convention as `parsePhtTimeOfDay`).
- `getDayOfWeekPht(d)` → use `format(new TZDate(d.getTime(), TIME_ZONE), 'i')` (ISO day) instead of the `toLocaleString` trick.

### Batch 4 — `utils/dto-helpers.ts:formatDate` (bug fix)

Current code at `utils/dto-helpers.ts:14-20` uses host-TZ accessors (`getFullYear`, `getMonth`, `getDate`). Input is a UTC-midnight `Date` (parsed from `yyyy-MM-dd`); on a non-UTC server host, the accessors return the previous or next day. Fix: replace the body with `formatYmdPht(date)` from `utils/date-format.ts` so the formatter is timezone-pinned and uses `TZDate`.

### Batch 5 — DB-layer UTC-midnight pattern (NO CHANGE)

Deliberately left as-is in:

- `data/cashier-booking-dto.ts` lines 80, 89, 307, 324
- `data/cashier-booking-dto.ts` line 307 (PHT-offset `+08:00` is intentional — feeds `getDayOfWeekPht`)
- `data/revenue-where.ts` lines 33-35, 54-56
- `data/booking-dto.ts` lines 804, 807-808, 815-816, 938-940, 942
- `services/booking-service.ts` line 278

Optional follow-up: extract a named helper `phtDayAsUtcMidnight(ymd)` (= `new Date(\`${ymd}T00:00:00.000Z\`)`) to make intent explicit and reduce comment noise. Low priority.

## Verification

After each batch:

1. `npx tsc --noEmit` — must stay clean.
2. `npm run lint` — must stay clean.
3. Smoke test the touched pages:
   - `/admin` and `/admin/bookings` — date columns render correctly.
   - `/cashier/bookings` — date columns render correctly.
   - `/cashier/revenue` — date columns render correctly.
   - `/customer` (next-booking card) — date renders correctly.
   - `/courts/[id]` (booking panel) — "today" comparison still works (server vs client hydration).
4. For Batch 4: confirm `formatDate` output is unchanged on UTC host; on non-UTC host, it should also stay unchanged (previously broken).

## Out of scope

- `components/shared/footer.tsx`, `data/reference-sequence-dto.ts`, `app/(protected)/cashier/revenue/export/route.ts` — copyright / audit timestamps using `new Date()` deliberately; no PHT semantics.
- `app/(protected)/cashier/bookings/_components/time-left-cell.tsx`, `app/(protected)/cashier/bookings/_components/check-in-button.tsx` — millisecond math only, no PHT semantics.
- `data/booking-dto.ts` openTime/closeTime handling (lines 216, 219, 245, 555, 717, 1071) — needs deeper review of operating-hours relationship; deferred.

# Spec: CHECKED_IN → COMPLETED sweep transition

**Date:** 2026-08-13
**Branch:** `20-auth-add-user-type-admincustomer-role`
**Scope:** single-file refactor of `lib/cashier/sweep-expired-bookings.ts` plus a new unit test and one Playwright regression case.

## Problem

The `sweepExpiredBookingsToNoShow` function (run on every `/cashier/bookings` page render) currently converts **both** `CONFIRMED` and `CHECKED_IN` past-`endAt` rows to `NO_SHOW`. This is semantically wrong:

- A `CONFIRMED` booking whose customer never arrived → `NO_SHOW` is correct.
- A `CHECKED_IN` booking whose customer arrived and played → should be `COMPLETED`, not `NO_SHOW`.

Observed consequence: a customer who actually played gets the "No Show" badge in the cashier table, which misrepresents the booking outcome and corrupts any downstream "no-show rate" metric.

## Goal

After this fix, when a row's `endAt` has passed:

| Current `status` | New `status` |
|---|---|
| `CONFIRMED` (customer never arrived) | `NO_SHOW` (unchanged) |
| `CHECKED_IN` (customer played) | `COMPLETED` (new) |

`COMPLETED` is already a member of the `BookingStatus` enum (`prisma/schema.prisma:397`) and is already in the active-statuses set used by the slot-overlap query (`data/booking-dto.ts:176`, `actions/cashier-booking-actions.ts:246`) and the revenue report (`data/report-dto.ts:50-54`). No enum migration, no schema change.

## Non-goals

- No manual "Mark Completed" cashier button (user chose auto-only).
- No email / push notification on completion.
- No change to the customer's "today" view (the `Completed` badge replaces `No Show` in place).
- No change to the slot-overlap query: `COMPLETED` stays in the active-statuses set because the slot was used.
- No change to the `TimeLeftCell` component — `isActivePlayStatus` already returns false for non-`CHECKED_IN` statuses, so a `COMPLETED` row naturally shows `—`.
- No new admin/reporting dashboard entry; the existing reports already include `COMPLETED` in `REVENUE_STATUSES`.

## Design

### File changed: `lib/cashier/sweep-expired-bookings.ts`

**Public function** (refactored): `sweepExpiredBookingsToNoShow`. Name kept for import stability; doc comment updated to mention the `COMPLETED` branch. Return type changes from `{ sweptCount: number }` to `{ sweptToNoShow: number; sweptToCompleted: number }`.

**New private helper** (added in the same file):

```ts
type TerminalStatus =
  | typeof BookingStatus.NO_SHOW
  | typeof BookingStatus.COMPLETED;

async function applyTerminalStatus(
  ids: string[],
  terminal: TerminalStatus
): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await prisma.booking.updateMany({
    where: { id: { in: ids }, status: expectedSourceStatus(terminal) },
    data: { status: terminal },
  });
  return result.count;
}
```

Where `expectedSourceStatus(terminal)` maps `NO_SHOW` → `CONFIRMED` and `COMPLETED` → `CHECKED_IN`. The status filter on the `where` clause is the race-condition guard (see Error handling below).

### Refactored sweep flow

```ts
export async function sweepExpiredBookingsToNoShow(): Promise<{
  sweptToNoShow: number;
  sweptToCompleted: number;
}> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);

  // Leg 1: past-dated active rows.
  const pastExpired = await prisma.booking.findMany({
    where: {
      date: { lt: todayDate },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true, status: true },
  });
  const pastCheckedIn = pastExpired
    .filter((b) => b.status === BookingStatus.CHECKED_IN)
    .map((b) => b.id);
  const pastConfirmed = pastExpired
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .map((b) => b.id);

  // Leg 2: today's active rows past endTime.
  const nowPhtTimeStr = computeNowPhtTimeString();

  const todayActiveRows = await prisma.$queryRaw<
    { id: string; endTime: Date; status: BookingStatus }[]
  >`
    SELECT id, endTime, status
    FROM booking
    WHERE DATE_FORMAT(date, '%Y-%m-%d') = ${todayYmd}
      AND status IN ('CONFIRMED', 'CHECKED_IN')`;

  const todayExpiredCheckedIn = todayActiveRows
    .filter((b) => b.status === BookingStatus.CHECKED_IN)
    .filter((b) => endTimeIsPast(b.endTime, nowPhtTimeStr))
    .map((b) => b.id);
  const todayExpiredConfirmed = todayActiveRows
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .filter((b) => endTimeIsPast(b.endTime, nowPhtTimeStr))
    .map((b) => b.id);

  // Apply transitions in parallel.
  const [sweptToCompleted, sweptToNoShow] = await Promise.all([
    applyTerminalStatus(
      [...pastCheckedIn, ...todayExpiredCheckedIn],
      BookingStatus.COMPLETED
    ),
    applyTerminalStatus(
      [...pastConfirmed, ...todayExpiredConfirmed],
      BookingStatus.NO_SHOW
    ),
  ]);

  if (sweptToCompleted + sweptToNoShow > 0) {
    console.info(
      `[cashier.sweep] Marked ${sweptToNoShow} as NO_SHOW, ${sweptToCompleted} as COMPLETED`
    );
  }
  return { sweptToNoShow, sweptToCompleted };
}
```

`endTimeIsPast(endTime: Date, nowPhtTimeStr: string): boolean` is a tiny private helper extracted from the existing inline filter for readability.

### Why two `updateMany` per render (not one with `CASE WHEN`)

- Keeps the typed `prisma.booking.updateMany` query builder (per `docs/workflow/06-backend-conventions.md`).
- No raw SQL for the write path.
- Status filter on the `where` clause gives a free race-condition guard.
- The two `updateMany` calls run in parallel via `Promise.all` — single round-trip pair, not 4 sequential.

## Error handling

1. **`findMany` / `$queryRaw` throws** → propagates; no transitions applied. Same behavior as today.
2. **`updateMany` throws** (rare) → `Promise.all` rejects, the other side's effect is already committed. The framework logs. Partial sweep is safer than no sweep.
3. **Empty id lists** → `applyTerminalStatus` short-circuits, no SQL issued.
4. **Race condition** (row status changes between SELECT and UPDATE) → the `where: { id, status: expectedSource }` filter makes the affected row a no-op rather than overwriting the new status. Sweep is idempotent and safe under concurrent writes.
5. **Re-sweep on re-render within the same minute** → both legs' source-status filters exclude already-terminal rows; second call returns all zeros.
6. **`checkedInAt` is preserved** on rows that transition to `COMPLETED` (historical "when did they arrive" record).

## Data flow on every `/cashier/bookings` render

```
page.tsx fetchTabRows(tab)
  └─ await sweepExpiredBookingsToNoShow()
       ├─ Leg 1 (past dates, date < todayDate):
       │    ├─ findMany { date < todayDate, status IN (CONFIRMED, CHECKED_IN) }
       │    ├─ partition by status:
       │    │    ├─ CHECKED_IN ids → updateMany → COMPLETED
       │    │    └─ CONFIRMED  ids → updateMany → NO_SHOW
       │
       └─ Leg 2 (today, endTime < nowPhtTimeStr):
            ├─ raw SQL: SELECT id, endTime, status WHERE date=today
            │           AND status IN (CONFIRMED, CHECKED_IN)
            ├─ partition by status + endTime filter:
            │    ├─ CHECKED_IN ids → updateMany → COMPLETED
            │    └─ CONFIRMED  ids → updateMany → NO_SHOW
            └─ log swept counts
  └─ getCashierBookingsAction(...) — unchanged
       └─ returns rows including COMPLETED + NO_SHOW
            └─ <TimeLeftCell> renders "—" for both terminal states
```

## Callers / consumers of the changed return type

| Caller | Old usage | New usage |
|---|---|---|
| `app/(protected)/cashier/bookings/page.tsx:22` | `await sweepExpiredBookingsToNoShow()` (ignores return) | unchanged — call site already discards the return value |

No other call sites exist in the repo (`grep -rn "sweepExpiredBookingsToNoShow"` confirms only `page.tsx` imports it).

## Testing

### Layer 1 — Unit tests (new)

`lib/cashier/sweep-expired-bookings.test.ts` (or `.spec.ts` — match the project's existing test extension; check `package.json` for the runner and existing test files):

1. Empty DB → `{ sweptToNoShow: 0, sweptToCompleted: 0 }`, no `updateMany` issued.
2. Past-dated mixed: 1 CHECKED_IN + 1 CONFIRMED → both transition correctly, two `updateMany` calls.
3. Today's past-`endAt` mixed → both transition correctly.
4. Active rows (future start / endAt > now) → unchanged, all zeros.
5. Idempotency: second call returns zeros.
6. Race-condition safety: mock `prisma.booking.updateMany` to observe a row whose status changed mid-sweep; the status filter on `where` makes it a no-op.
7. Return shape: new keys present, old `sweptCount` absent.

### Layer 2 — Update existing Playwright spec

`tests/cashier-bookings-list.spec.ts:14` (TEST-4 → CHECKED_IN seed line) is still valid. If the spec asserts on the sweep's return value or the log line, update those assertions to the new shape and the new log format.

### Layer 3 — E2E Playwright regression (new)

1. Insert via mcp__mysql: 1 CONFIRMED past-`endAt` row, 1 CHECKED_IN past-`endAt` row (same pattern as the existing TEST-4 setup).
2. Navigate to `/cashier/bookings?tab=today`.
3. Assert CONFIRMED row's status badge reads "No Show".
4. Assert CHECKED_IN row's status badge reads "Completed".
5. Assert the "Time Remaining" cell on the COMPLETED row shows `—`.

## Rollout

Single commit on the current branch. No backfill script — the sweep is idempotent and runs on the next render after deploy, so any pre-existing `CHECKED_IN` rows past `endAt` will auto-transition to `COMPLETED` on the cashier's next page load. The `checkedInAt` timestamp is preserved.

## Open questions

None — all design decisions captured above.

## Reference: files inspected

- `lib/cashier/sweep-expired-bookings.ts:57-119` — current sweep implementation
- `app/(protected)/cashier/bookings/page.tsx:17-66` — page render + sweep invocation
- `app/(protected)/cashier/bookings/_components/time-left-cell.tsx:9-67` — countdown component
- `data/booking-dto.ts:176,439-449` — overlap query, `markBookingCheckedIn`
- `actions/cashier-booking-actions.ts:246,419-444` — cashier overlap, `checkInBookingAction`
- `services/booking-service.ts:483-515` — `checkInBooking` guard (unchanged)
- `data/report-dto.ts:50-54` — `REVENUE_STATUSES` (already includes `COMPLETED`)
- `prisma/schema.prisma:397` — `BookingStatus` enum

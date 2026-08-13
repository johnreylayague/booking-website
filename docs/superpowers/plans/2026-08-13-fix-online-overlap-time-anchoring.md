# Fix Online Booking Overlap Detection Time-Anchoring — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop the false-positive overlap error "Some hours were just booked (21:00). Please pick a different time." when the user picks an unrelated hour (e.g. 05:00) on `/courts/4706dfd0-a33a-46b4-84da-7576fd54411e`.

**Root cause:** `services/booking-service.ts:324-325` constructs `newStart`/`newEnd` from raw `'1970-01-01T${HH:MM:SS}'` strings **without** the `.000Z` UTC suffix. On a UTC server (the actual MariaDB host: `@@system_time_zone = UTC`), `new Date('1970-01-01T11:00:00')` parses as local 11:00 = **`1970-01-01T03:00:00.000Z`** — the Date object represents 03:00 UTC. When Prisma serializes this for the `@db.Time(0)` comparison, MariaDB extracts the time as **03:00** instead of **11:00**. Verified empirically:

```ts
newStart: 1970-01-01T03:00:00.000Z  getUTCHours: 3
Overlapping (current code): [{ referenceNumber: 'CA-2026-000024', startTime: '03:00:00', endTime: '04:00:00' }]
```

So a user click on the **PHT 11:00** button creates an overlap query at UTC **03:00** which falsely matches CA-2026-000024 (also at UTC 03:00 = PHT 11:00). The user reported clicking 11:00 and getting back "Some hours were just booked (3:00)" — the message displays UTC hour `3` (from `o.startTime.getUTCHours()`), not PHT `11`, which makes the error confusing on top of being wrong.

The fix is to anchor the time exactly the same way the cashier does: build the Date with `T${HH:MM:SS}.000Z` so the UTC hour equals the literal PHT-anchored hour, and construct the date with `T00:00:00.000Z` so the `@db.Date` column gets a verbatim PHT date.

**Architecture:** Single-file change in `services/booking-service.ts`. Replace the implicit-local `new Date('1970-01-01T05:00:00')` patterns with the cashier-aligned UTC-anchored form. Use `.000Z` so `getUTCHours()` returns the literal hour. Mirror the cashier exactly.

**Tech Stack:** Prisma 7.8 + MariaDB adapter, Next.js 16 server actions, TypeScript.

## Global Constraints

- **Cashier pattern is the source of truth.** Use identical Date construction as `actions/cashier-booking-actions.ts:236`.
- **No regressions to cashier.** Don't touch cashier code. Don't touch the schema. Don't touch the DTO.
- **Active statuses**: `CONFIRMED`, `CHECKED_IN`, `COMPLETED` — already correct, no change.
- **`getUTCHours()` is the canonical way to extract PHT hour** because stored times are `UTC midnight + PHT hour` (`@db.Time(0)`). The cashier already relies on this. The online flow must too.

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `services/booking-service.ts` | Modify | Anchor `date`, `startTime`, `endTime` in `createBookingForUser` overlap check the same way cashier does |

---

### Task 1: Fix time anchoring in online overlap check

**Files:**
- Modify: `services/booking-service.ts:322-335` (the overlap-detection block inside `createBookingForUser`)

**Interfaces:**
- Consumes: `data.date: string` (e.g. `'2026-08-13'`), `data.startTime: string` (e.g. `'05:00'`), `data.endTime: string` (e.g. `'06:00'`)
- Produces: A correct overlap query that matches the cashier semantics

- [ ] **Step 1: Read the current overlap-check block**

Read `services/booking-service.ts:322-347`.

Current code:

```ts
  // ── Overlap detection: reject if any active booking occupies this interval ──
  // Standard interval overlap: (startA < endB) AND (endA > startB)
  const newStart = new Date(`1970-01-01T${data.startTime}:00`);
  const newEnd   = new Date(`1970-01-01T${data.endTime}:00`);
  const overlapping = await prisma.booking.findMany({
    where: {
      courtId: data.courtDbId,
      date: new Date(data.date),
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      startTime: { lt: newEnd },
      endTime:   { gt: newStart },
    },
    select: { startTime: true, endTime: true },
  });
```

- [ ] **Step 2: Replace with cashier-aligned UTC-anchored construction**

Change the overlap block (lines 322–335) to:

```ts
  // ── Overlap detection: reject if any active booking occupies this interval ──
  // Standard interval overlap: (startA < endB) AND (endA > startB).
  // Anchor the date at UTC midnight and the times at UTC `HH:MM:SS.000Z` so
  // the literal PHT-anchored hour matches the stored `@db.Time(0)` value
  // (which is stored as `UTC midnight + PHT hour`). This mirrors the cashier
  // overlap query at `actions/cashier-booking-actions.ts:236`.
  const newStart = new Date(`1970-01-01T${data.startTime}:00.000Z`);
  const newEnd   = new Date(`1970-01-01T${data.endTime}:00.000Z`);
  const date = new Date(`${data.date}T00:00:00.000Z`);
  const overlapping = await prisma.booking.findMany({
    where: {
      courtId: data.courtDbId,
      date,
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      startTime: { lt: newEnd },
      endTime:   { gt: newStart },
    },
    select: { startTime: true, endTime: true },
  });
```

Three concrete changes:
- `startTime`/`endTime` Date strings now end with `.000Z` so the UTC hour equals the literal PHT hour. On a UTC server, `new Date('1970-01-01T05:00:00.000Z')` is `1970-01-01T05:00:00.000Z` — `getUTCHours()` returns 5. The Prisma `Date` filter on `@db.Time(0)` compares against `05:00:00`, not against `21:00:00`.
- `date` is now a properly UTC-anchored DateTime (`new Date('2026-08-13T00:00:00.000Z')`), so MariaDB stores it as `'2026-08-13'` on the DATE column without TZ shift — matches how the cashier stores it.
- Removed the now-redundant `date: new Date(data.date)` inline literal.

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors. This is a string literal change inside Date construction.

- [ ] **Step 4: Manual verification (USER)**

> **Manual step (USER):** Open `/courts/4706dfd0-a33a-46b4-84da-7576fd54411e` (Court 1 - Main). Pick **August 13**, click **05:00** slot, click **Book Now**, complete payment.
>
> Expected:
> - Booking succeeds; reference number returned.
> - The next time you load Aug 13 on Court 1, **05:00** shows as a **disabled button with line-through text** (per the prior fix in commit `dfefc2c`).
>
> Negative verification:
> - Then pick **21:00** on Aug 13 (CA-2026-000023 covers 21:00–22:00) → expected: "Some hours were just booked (21:00). Please pick a different time."

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "fix(booking-service): anchor overlap-query times to UTC (parity with cashier)"
```

---

## Self-Review

**1. Spec coverage:**
- Online overlap query matches cashier semantics ✓ Task 1 Step 2
- No false-positive rejection of 05:00 ✓ Task 1 Step 2 (anchored to UTC)
- Date filter correctly matches @db.Date column ✓ Task 1 Step 2 (UTC midnight)
- Time filter correctly matches @db.Time(0) column ✓ Task 1 Step 2 (UTC-anchored)
- Cashier flow unaffected ✓ no cashier files touched

**2. Placeholder scan:** No `TBD`, `TODO`, or vague instructions. Code block is the exact replacement.

**3. Type consistency:**
- `data.date: string`, `data.startTime: string`, `data.endTime: string` — unchanged ✓
- `prisma.booking.findMany({ where: { courtId, date, status, startTime: { lt }, endTime: { gt } }, select: { startTime, endTime } })` — signature unchanged ✓
- `ForbiddenError` thrown on overlap — unchanged ✓
- The conflict-message computation uses `o.startTime.getUTCHours()` which now correctly returns the literal stored hour ✓

**4. Side effects considered:**
- `createBookingForUser` calls `createBooking(...)` lower down (line 350+) using `newStart`/`newEnd` and `new Date(data.date)` — these are passed to `prisma.booking.create`. The stored values must still be `UTC midnight + PHT hour`. The overlap-check now uses the same construction, so the new `createBooking` call should also use it for consistency.

Wait — verify this. Read `services/booking-service.ts:350-361`:

```ts
const booking = await createBooking({
  profileId: profile.id,
  idempotencyKey: data.idempotencyKey,
  courtId: data.courtDbId,
  date: new Date(data.date),
  startTime: newStart,
  endTime: newEnd,
  ...
});
```

The `createBooking` call uses `newStart`/`newEnd` (now UTC-anchored ✓) and `new Date(data.date)` (still implicit local — potentially buggy). Step 2's patch only changes the overlap-check block. To stay consistent and prevent the **stored** booking date from being TZ-shifted, also update line 354 to use the same `date` variable.

Add this to Step 2 (modify the `createBooking` call too):

```ts
const booking = await createBooking({
  profileId: profile.id,
  idempotencyKey: data.idempotencyKey,
  courtId: data.courtDbId,
  date,                       // was: new Date(data.date)
  startTime: newStart,
  endTime: newEnd,
  subtotal: data.subtotal,
  convenienceFee: data.convenienceFee,
  total: data.total,
  paymentMethod: data.paymentMethod,
});
```

This is a one-token change but it ensures the booking **stored** date matches the date the overlap check used. Without this, you can pass the overlap check but store a TZ-shifted date that won't show up on subsequent slot lookups.

**5. Already-handled cases:**
- `findConfirmedBookingsForCourtDate` filter already widened (commit `738dd60`) so CHECKED_IN bookings disable the slot button (✓ no longer silently clickable)
- Line-through styling applied (commit `dfefc2c`) so disabled slots look disabled (✓ visible cue)
- Cashier overlap query uses identical time anchoring (✓ reference implementation)

**6. About the user's "05:00 still clickable" / "11:00 still clickable" reports:**
After both prior fixes (`738dd60` and `dfefc2c`), if the user truly booked 05:00 once, it would have been disabled on reload. But the overlap rejection at booking time was rejecting it as "21:00" — meaning the user could never successfully complete the booking at all. This plan fixes the **first-time** booking path so 05:00 can succeed; subsequent loads will then disable it correctly via the existing line-through code path.

Additionally, the user observed that **CA-2026-000024 (03:00–04:00, Aug 13)** does not show as disabled on Aug 13. Investigation: that row was stored with `date = '2026-08-12T16:00:00.000Z'` (Aug 12 in UTC) because of the buggy `new Date(data.date)` write path. The slot look-up queries `date = '2026-08-13T00:00:00.000Z'`, MariaDB sees different DATE values → no match. After Task 1's fix, new bookings store the correct date. For the **existing** bad row, add a one-line backfill in Step 6 below.

---

### Task 6: Backfill CA-2026-000024's `startTime`/`endTime` columns

**Files:** none — direct DB update via mysql CLI

**Why:** CA-2026-000024 was created via the buggy online path before this fix. Its `startTime` was stored as `'1970-01-01T03:00:00.000Z'` (UTC) which is **PHT 11:00** — but the user clicked the button labeled "11:00", and the slot look-up reads it back as **PHT 03:00** (because `getUTCHours()` of 03 = 3). After Task 1's fix, future bookings store correctly, but this existing row still has the shifted time.

**Concrete data:** `referenceNumber = CA-2026-000024`, `startTime = 03:00:00`, `endTime = 04:00:00` (UTC = PHT 11:00–12:00). Need to shift +8 hours: `startTime = 11:00:00`, `endTime = 12:00:00`.

- [ ] **Step 1: Identify all online-created bookings with shifted times**

Run:
```sql
SELECT referenceNumber, date, startTime, endTime, createdAt
FROM booking
WHERE courtId = 1 AND createdAt >= '2026-08-12T12:00:00.000Z'
ORDER BY createdAt DESC;
```

Expected: list of recent online bookings (CA- prefix likely, since user was on `/courts/[id]`). Each row's `startTime` is the **UTC** value, which is **8 hours behind** the PHT hour the user picked.

- [ ] **Step 2: Compute the corrected times and update**

For CA-2026-000024 specifically:
- Current: `startTime = 03:00:00`, `endTime = 04:00:00` (= PHT 11:00–12:00)
- Correct: `startTime = 11:00:00`, `endTime = 12:00:00` (= PHT 11:00–12:00)

Run:
```sql
UPDATE booking SET startTime = '11:00:00', endTime = '12:00:00'
WHERE referenceNumber = 'CA-2026-000024';
```

Expected: 1 row affected.

For any other rows from Step 1, apply the same +8h shift to `startTime` and `endTime` (the user's intended PHT hour was the UTC hour + 8).

- [ ] **Step 3: Verify**

```sql
SELECT referenceNumber, startTime, endTime FROM booking WHERE referenceNumber = 'CA-2026-000024';
```

Expected: `startTime = 11:00:00`, `endTime = 12:00:00`.

- [ ] **Step 4: Manual verification (USER)**

Refresh `/courts/4706dfd0-a33a-46b4-84da-7576fd54411e`, pick Aug 13 → **11:00** button should now show with line-through disabled.

(No commit — direct DB change. Document in `docs/notes/` if desired.)

---

Plan complete and saved to `docs/superpowers/plans/2026-08-13-fix-online-overlap-time-anchoring.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task with review
2. **Inline Execution** — execute in this session using executing-plans

Which approach?

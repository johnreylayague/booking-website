# Disable Time-Slot Buttons for Already-Booked Slots — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Disable the "Available Time Slots" buttons on `/courts/[id]` for slots that are already booked (CONFIRMED, CHECKED_IN, or COMPLETED). The UI already honors `slot.available === false` via `disabled={!slot.available}` at `components/shared/booking-panel-client.tsx:286` — the bug is that the server returns `available: true` for slots that are CHECKED_IN.

**Root cause:** `findConfirmedBookingsForCourtDate` in `data/booking-dto.ts:151–160` filters `where: { status: BookingStatus.CONFIRMED }` only — it excludes `CHECKED_IN` bookings. The matching cashier overlap query at `actions/cashier-booking-actions.ts:246` correctly includes `CONFIRMED`, `CHECKED_IN`, and `COMPLETED`. As a result, a CHECKED_IN booking like BK-2026-000018 (Court 1, Aug 13, 18:00–19:00) leaves hour 18 marked available in the UI even though the slot is occupied.

**Architecture:** Single-file change to widen the status filter in `findConfirmedBookingsForCourtDate`. The function name becomes slightly misleading (it now returns active bookings, not just confirmed), so the doc comment is updated. No UI changes needed — the button's existing `disabled` attribute honors `slot.available`.

**Tech Stack:** Prisma 7.8 + MariaDB adapter, Next.js 16 server actions, TypeScript.

## Global Constraints

- **Active statuses**: `CONFIRMED`, `CHECKED_IN`, `COMPLETED` — match the cashier overlap query exactly. Exclude `CANCELLED`, `REFUNDED`, `NO_SHOW`.
- **No UI changes**: The button at `components/shared/booking-panel-client.tsx:286` already has `disabled={!slot.available}` and `className={!slot.available ? 'opacity-50' : ''}`. Just fix the server data.
- **Function name preserved**: Keep `findConfirmedBookingsForCourtDate` to avoid touching all callers and the spec docs that reference it. Update the doc comment only.
- **Sole consumer**: `getAvailableSlotsForDate` in `services/booking-service.ts:171` is the only caller. No other DTO or UI touches this function.

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `data/booking-dto.ts` | Modify | Widen `findConfirmedBookingsForCourtDate` status filter from `CONFIRMED` only to `CONFIRMED \| CHECKED_IN \| COMPLETED` |

---

### Task 1: Update `findConfirmedBookingsForCourtDate` status filter

**Files:**
- Modify: `data/booking-dto.ts:151–160`

**Interfaces:**
- Consumes: `courtId: number`, `date: Date`
- Produces: `ConfirmedBookingSlotDTO[]` (signature unchanged)

- [ ] **Step 1: Read current function body**

Run: `grep -n "findConfirmedBookingsForCourtDate" data/booking-dto.ts`

Confirm body spans lines 151–160.

- [ ] **Step 2: Update the status filter and doc comment**

Replace lines 151–160 with:

```ts
/**
 * Find all *active* bookings (CONFIRMED, CHECKED_IN, COMPLETED) for a court on a
 * given date — returns just the start/end times. Used by
 * `getAvailableSlotsForDate` to mark occupied slots as unavailable in the UI.
 *
 * Despite the historical name, this is NOT just CONFIRMED: a CHECKED_IN booking
 * still occupies the slot and must show as unavailable. Matches the cashier
 * overlap query at `actions/cashier-booking-actions.ts:240`.
 *
 * CANCELLED / REFUNDED / NO_SHOW are excluded — those slots are free again.
 */
export async function findConfirmedBookingsForCourtDate(
  courtId: number,
  date: Date
): Promise<ConfirmedBookingSlotDTO[]> {
  const rows = await prisma.booking.findMany({
    where: {
      courtId,
      date,
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
    },
    select: { startTime: true, endTime: true },
  });
  return rows.map((row) => ({ startTime: row.startTime, endTime: row.endTime }));
}
```

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors. The `BookingStatus` import on line 5 is no longer used by this function — if it becomes unused after this change, that's fine (TypeScript ignores unused imports by default; the project may or may not have an ESLint rule for it).

If `BookingStatus` is the ONLY usage and ESLint flags it as unused, drop the import:

```ts
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
```

Otherwise leave the import.

- [ ] **Step 4: Manual verification (USER)**

> **Manual step (USER):** Open `/courts/<id>` for Court 1, pick **August 13** in the date picker.
> 
> Expected:
> - The 18:00 button is **disabled** (BK-2026-000018 is CHECKED_IN for that slot)
> - The 19:00 button is **disabled** (CA-2026-000021 and BK-2026-000017 cover it)
> - The 20:00 button is enabled (only CA-2026-000022 covers 18:00–20:00, so 20:00 is free)

- [ ] **Step 5: Commit**

```bash
git add data/booking-dto.ts
git commit -m "fix(booking-dto): include CHECKED_IN bookings in slot availability"
```

---

## Self-Review

**1. Spec coverage:**
- Disable buttons for CHECKED_IN bookings ✓ Task 1 Step 2
- Match cashier overlap query semantics ✓ Task 1 Step 2
- No UI changes (existing `disabled` prop already wires through) ✓ Task 1 Step 2

**2. Placeholder scan:** No `TBD`, `TODO`, or vague instructions. All code blocks contain concrete implementations.

**3. Type consistency:**
- `findConfirmedBookingsForCourtDate(courtId: number, date: Date): Promise<ConfirmedBookingSlotDTO[]>` signature unchanged ✓
- Same DTO type as before — no consumer changes needed ✓
- Status list `['CONFIRMED', 'CHECKED_IN', 'COMPLETED']` matches cashier exactly ✓

**4. Side effects considered:**
- `getAvailableSlotsForDate` will now also exclude hours covered by CHECKED_IN / COMPLETED bookings. This is the desired behavior — same as cashier.
- No other consumer. `git grep` confirmed only `services/booking-service.ts` reads this function.

**5. Already-handled cases:**
- The cashier flow already had this fix (Task 1 of the prior overlap-detection plan). The online flow was missed because `findConfirmedBookingsForCourtDate` predates the cashier implementation.
- The UI `disabled={!slot.available}` prop is wired correctly — the bug was server-side data only.

---

Plan complete and saved to `docs/superpowers/plans/2026-08-13-include-checkedin-in-slot-availability.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task with review
2. **Inline Execution** — execute tasks in this session with executing-plans

Which approach?

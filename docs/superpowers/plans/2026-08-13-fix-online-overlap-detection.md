# Fix Online Booking Overlap Detection — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prevent overlapping bookings on the same court/date from being created via the online path (`/courts/[id]`). The cashier path (`/cashier/pos`) already has overlap detection.

**Root cause:** `createBookingForUser` in `services/booking-service.ts` only checks `idempotencyKey` for replay safety — it has **no overlap check** against existing CONFIRMED/CHECKED_IN/COMPLETED bookings. When CA-2026-000022 (18:00–20:00) was booked, CA-2026-000021 (19:00–20:00) was already on Court 1 Aug 12, but the transaction succeeded anyway.

**Architecture:** Add an overlap query to `createBookingForUser` mirroring the existing cashier pattern at `actions/cashier-booking-actions.ts:240–261`. Throw a `ForbiddenError` with a clear message; update the `bookCourt` action's catch block to surface `error.message` instead of a generic string.

**Tech Stack:** Prisma 7.8 + MariaDB adapter, Next.js 16 server actions, TypeScript.

## Global Constraints

- **MariaDB / Prisma time storage**: Times are stored as `DateTime @db.Time(0)` — the `Date` object's UTC hour equals the PHT hour because of how `new Date('1970-01-01T19:00:00')` is constructed (UTC midnight + PHT hour).
- **Same overlap logic as cashier**: The cashier `createCashierBooking` at `actions/cashier-booking-actions.ts:240–261` already has a working overlap check. Copy its query pattern verbatim.
- **Active statuses for overlap**: `CONFIRMED`, `CHECKED_IN`, `COMPLETED` — exclude `CANCELLED`, `REFUNDED`, `NO_SHOW`.
- **ForbiddenError for conflict**: The action's existing error handling already maps `ForbiddenError` to the `FORBIDDEN` form state, which the booking form knows how to display. The catch block currently returns a generic message — it must be updated to surface `error.message`.

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `services/booking-service.ts` | Modify | Add overlap check in `createBookingForUser`; drop dead `userId` from `CreateBookingInput` type and call site |
| `actions/booking-actions.ts` | Modify | Update `bookCourt`'s `ForbiddenError` catch to return `error.message` (currently returns generic string) |
| `tests/cashier-booking.spec.ts` | Verify (no regression) | Existing cashier overlap test is `test.skip` — no running overlap test to break, but cashier flow must remain unaffected |

---

### Task 1: Add overlap check to `createBookingForUser`

**Files:**
- Modify: `services/booking-service.ts:299–337` (`createBookingForUser` function body)

**Interfaces:**
- Consumes: `courtDbId`, `date`, `startTime`, `endTime` from input data
- Produces: `ForbiddenError` thrown when an overlap exists (same court + date + interval intersection)

- [ ] **Step 1: Read current `createBookingForUser` body**

Run: `grep -n "createBookingForUser" services/booking-service.ts`

Confirm body spans lines 299–337 and currently has no overlap check.

- [ ] **Step 2: Add overlap query and remove `userId` from the `createBooking` call**

Replace the current `createBooking(...)` call block (lines 322–334) with:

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

  if (overlapping.length > 0) {
    const conflictHours = overlapping.flatMap((o) => {
      // Stored hours are PHT-anchored (UTC midnight + PHT hour).
      const s = o.startTime.getUTCHours();
      const e = o.endTime.getUTCHours();
      return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
    });
    throw new ForbiddenError(
      `Some hours were just booked (${conflictHours.join(', ')}). Please pick a different time.`
    );
  }
  // ───────────────────────────────────────────────────────────────────────────

  const booking = await createBooking({
    profileId: profile.id,
    idempotencyKey: data.idempotencyKey,
    courtId: data.courtDbId,
    date: new Date(data.date),
    startTime: newStart,
    endTime: newEnd,
    subtotal: data.subtotal,
    convenienceFee: data.convenienceFee,
    total: data.total,
    paymentMethod: data.paymentMethod,
  });
```

This change:
- Adds the overlap check before booking creation
- Drops `userId: user.id` from the `createBooking` call (the type still has it but we no longer pass it — harmless, removed in Task 3)

- [ ] **Step 3: Verify `ForbiddenError` is imported**

Run: `grep -n "ForbiddenError" services/booking-service.ts | head -5`

Expected: import line `import { ForbiddenError } from '@/lib/errors';` exists at the top. (Confirmed already at line 6.)

- [ ] **Step 4: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors in `services/booking-service.ts`. The `userId` field on `CreateBookingInput` is now unused at the call site but the type still allows it (harmless — Task 3 cleans the type).

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "fix(booking-service): add overlap detection to createBookingForUser"
```

---

### Task 2: Surface `error.message` in `bookCourt` ForbiddenError handler

**Files:**
- Modify: `actions/booking-actions.ts:79` (the `message` field in the `ForbiddenError` catch branch)

**Interfaces:**
- Consumes: `ForbiddenError` thrown by `createBookingForUser` with a conflict-specific message
- Produces: `ActionResult.FORBIDDEN` form state with the conflict message displayed to the user (instead of the current generic "You do not have permission to perform this action.")

- [ ] **Step 1: Read current `bookCourt` catch block**

Read `actions/booking-actions.ts:69–87`. The current code is:

```ts
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: 'You do not have permission to perform this action.',
      };
    }
```

- [ ] **Step 2: Replace the generic message with `error.message`**

Change line 79 from:
```ts
        message: 'You do not have permission to perform this action.',
```
to:
```ts
        message: error.message,
```

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors.

- [ ] **Step 4: Commit**

```bash
git add actions/booking-actions.ts
git commit -m "fix(booking-actions): surface ForbiddenError message in FORBIDDEN response"
```

---

### Task 3: Drop dead `userId` from `CreateBookingInput` type

**Files:**
- Modify: `services/booking-service.ts:340` (`userId: string` field on `CreateBookingInput`)

**Interfaces:**
- Consumes: `CreateBookingInput` with `userId: string` field (line 340)
- Produces: `CreateBookingInput` without `userId` (TypeScript will flag the dead field once the call site in Task 1 no longer references it)

- [ ] **Step 1: Remove `userId: string` from the type**

Delete line 340 (`userId: string;`) from `services/booking-service.ts`.

- [ ] **Step 2: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors. The call site in `createBookingForUser` (updated in Task 1) no longer passes `userId`, so removing it from the type is safe.

- [ ] **Step 3: Commit**

```bash
git add services/booking-service.ts
git commit -m "refactor(booking-service): drop dead userId from CreateBookingInput"
```

---

### Task 4: Sanity-check cashier flow unaffected

**Files:** none — read-only verification

- [ ] **Step 1: Confirm cashier overlap test status**

Run: `grep -n "overlap\|conflict\|duplicate" tests/cashier-booking.spec.ts`

Expected: only `test.skip` overlap test exists (line 360). No running test exercises the cashier overlap query path.

- [ ] **Step 2: Run cashier booking tests for sanity**

Run: `npx playwright test tests/cashier-booking.spec.ts 2>&1 | tail -20`

Expected: tests pass (this plan does NOT modify cashier code, so no regression is possible — Task 4 is a defensive check).

If tests fail: investigate before committing. The likely cause is unrelated test data drift, not this plan.

---

## Self-Review

**1. Spec coverage:**
- Overlap detection added to online path ✓ Task 1
- Conflict message surfaced to UI ✓ Task 2
- Dead `userId` cleaned from `CreateBookingInput` ✓ Task 3
- Cashier flow unaffected ✓ Task 4

**2. Placeholder scan:** No `TBD`, `TODO`, or vague instructions. All code blocks contain concrete implementations.

**3. Type consistency:**
- `createBookingForUser(input: {...})` signature unchanged ✓
- `createBooking` called with explicit named fields (no `...data` spread that might re-introduce `userId`) ✓
- `ForbiddenError` used for conflict (matches cashier pattern) ✓
- `error.message` in FORBIDDEN response ✓

**4. Interval overlap logic:** `(startA < endB) AND (endA > startB)` — same as the cashier implementation at `cashier-booking-actions.ts:247–248`. Standard temporal overlap formula, correct for half-open intervals.

**5. Already-handled cases:**
- `/cashier/pos` overlap detection already exists and works (cashier bookings use `BK-` prefix, not affected by this fix)
- `getAvailableSlotsForDate` returns available slots based on existing bookings — not broken, just can't prevent race conditions (solved by server-side enforcement here)

**6. Manual verification (USER):**
After all 3 code tasks land, verify in the browser:
1. Log in as a customer; visit a court page (`/courts/<id>`).
2. Try to book a time range that overlaps an existing online booking (e.g. CA-2026-000022 covers 18:00–20:00 on Court 1 Aug 12 — try to book 19:00–20:00).
3. Expected: booking rejected with message containing the conflicting hours (e.g. "Some hours were just booked (19:00). Please pick a different time.").

---

Plan complete and saved to `docs/superpowers/plans/2026-08-13-fix-online-overlap-detection.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task with review
2. **Inline Execution** — execute tasks in this session using executing-plans

Which approach?

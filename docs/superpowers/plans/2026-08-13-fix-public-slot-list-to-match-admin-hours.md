# Fix Public Slot List to Match Admin Operating-Hours Configuration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On `/courts/[id]`, only show time-slot buttons for the hours actually configured in `/admin/operating-hours`. The DB stores the configured hours correctly (e.g. `[2, 8, 9, 10, ..., 22]` for Court 2 / Thursday) but the public-facing `getAvailableSlotsForDate` ignores that list and synthesizes a continuous range from min to max.

**Root cause:** `services/booking-service.ts:189` iterates a continuous range `for (let h = openHour; h < closeHour; h++)`. The DTO `findOperatingHoursForDay` (`data/booking-dto.ts:132-149`) already fetches the configured hours via `include: { slots: { select: { hour: true } } }` but **discards** them — it only returns `minHour`/`maxHour` as `openTime`/`closeTime`. So hours 3, 4, 5, 6, 7 (between admin's "02:00" slot and "08:00–22:00" range) are incorrectly shown as bookable even though admin never configured them.

**User evidence:** Court 2 / Thursday (`uuid=c37d7d41-7282-4904-890c-be826f64550d`, `dayOfWeek=4`, `operatingHoursId=12`). Admin config: `[2, 8, 9, 10, ..., 22]` (16 slots). DB confirms these exact rows in `operating_hours_slot`. UI shows 21 slots (continuous range 02:00–22:00). The 5 phantom hours (03:00, 04:00, 05:00, 06:00, 07:00) should not appear.

**Architecture:** Two-file change. (1) Update `OperatingHoursDTO` to carry the configured `hours: number[]` alongside the existing `openTime`/`closeTime` derived fields. (2) Update `getAvailableSlotsForDate` to iterate the configured `hours` list instead of synthesizing a continuous range. No schema change, no migration, no admin UI change.

**Tech Stack:** Prisma 7.8 + MariaDB adapter, Next.js 16 server actions, TypeScript.

## Global Constraints

- **Same fix applies to cashier if needed.** `getCashierBookingsPage` and `findCashierBookingsForDate` use the same `operatingHours.openTime`/`closeTime` for date filtering — verify they don't have the same bug, but they likely don't render slots, so no fix needed there.
- **Time-anchoring convention:** operating hours slots are stored as `Int` (PHT hour 0–23). The DTO already constructs `openTime`/`closeTime` as `Date` objects with `.000Z` UTC suffix so `getUTCHours()` returns the PHT hour. Continue using that pattern.
- **Don't break the cashier slot picker.** The cashier flow at `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` consumes `availableHours: number[]` and renders exactly those hours. We must keep that contract intact.

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `data/booking-dto.ts` | Modify | Add `hours: number[]` to `OperatingHoursDTO` return value |
| `services/booking-service.ts` | Modify | Iterate `operatingHours.hours` in `getAvailableSlotsForDate` instead of `openHour..closeHour` range |

---

### Task 1: Add `hours` array to OperatingHoursDTO return

**Files:**
- Modify: `data/booking-dto.ts:144-148` (return value of `findOperatingHoursForDay`)

**Interfaces:**
- Consumes: `row.slots: { hour: number }[]` already loaded via Prisma `include`
- Produces: `OperatingHoursDTO` with new `hours: number[]` field

- [ ] **Step 1: Find OperatingHoursDTO type definition**

Run: `grep -rn "OperatingHoursDTO" data/ lib/`

Expected: type definition somewhere under `lib/dto/` or `data/dto-types.ts`. Read it to confirm field shape.

- [ ] **Step 2: Add `hours: number[]` field to the type**

In the type definition file, add the field. Example if type is in `data/dto-types.ts`:

```ts
export type OperatingHoursDTO = {
  closed: boolean;
  openTime: Date;
  closeTime: Date;
  hours: number[];   // ← NEW: configured hours for the day, sorted asc
};
```

If the type is in a different file, apply the same addition there.

- [ ] **Step 3: Populate `hours` in `findOperatingHoursForDay`**

In `data/booking-dto.ts:141-148`, the current code is:

```ts
  const hours = row.slots.map((s) => s.hour);
  const minHour = hours[0] ?? 0;
  const maxHour = hours[hours.length - 1] ?? 0;
  return {
    closed: row.closed,
    openTime: new Date('1970-01-01T' + String(minHour).padStart(2,'0') + ':00:00.000Z'),
    closeTime: new Date('1970-01-01T' + String(maxHour + 1).padStart(2,'0') + ':00:00.000Z'),
  };
```

Replace with:

```ts
  const hours = row.slots.map((s) => s.hour);
  const minHour = hours[0] ?? 0;
  const maxHour = hours[hours.length - 1] ?? 0;
  return {
    closed: row.closed,
    openTime: new Date('1970-01-01T' + String(minHour).padStart(2,'0') + ':00:00.000Z'),
    closeTime: new Date('1970-01-01T' + String(maxHour + 1).padStart(2,'0') + ':00:00.000Z'),
    hours,
  };
```

The new field reuses the already-loaded `hours` array — no extra DB query.

- [ ] **Step 4: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors.

If the cashier or other consumers use `OperatingHoursDTO` and depend on the field shape, this addition is non-breaking (extra fields are backwards-compatible). If any consumer does an exhaustive object literal that lacks `hours`, the compiler will flag it — fix by including `hours: []` in those literals.

- [ ] **Step 5: Commit**

```bash
git add data/booking-dto.ts <dto-types-file>
git commit -m "feat(booking-dto): include configured hours[] in OperatingHoursDTO"
```

---

### Task 2: Iterate configured hours in `getAvailableSlotsForDate`

**Files:**
- Modify: `services/booking-service.ts:180-200` (the slot-building loop)

**Interfaces:**
- Consumes: `operatingHours: OperatingHoursDTO` (now includes `hours: number[]`)
- Produces: `TimeSlot[]` whose `time` field exactly matches the configured hours

- [ ] **Step 1: Read the current loop**

Read `services/booking-service.ts:180-200`. Current code:

```ts
  const slots: TimeSlot[] = [];
  // @db.Time(0) values are stored at UTC midnight; on a PHT server
  // `.getHours()` returns the local hour (UTC + 8), which silently shifts
  // any slot hour < 8 into the wrong range. Use `.getUTCHours()` so the
  // value matches the PHT-anchored hour convention used elsewhere
  // (e.g. `getHourPht` in lib/operating-hours).
  const openHour = operatingHours.openTime.getUTCHours();
  const closeHour = operatingHours.closeTime.getUTCHours();

  for (let h = openHour; h < closeHour; h++) {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    const isBlocked = blockedTimes.includes(timeStr);
    const isBooked = bookings.some((booking) => {
      const bookingStart = booking.startTime.getUTCHours();
      const bookingEnd = booking.endTime.getUTCHours();
      return h >= bookingStart && h < bookingEnd;
    });

    slots.push({ time: timeStr, available: !isBooked && !isBlocked });
  }

  return slots;
```

- [ ] **Step 2: Replace the loop with iteration over configured hours**

Replace the loop with:

```ts
  const slots: TimeSlot[] = operatingHours.hours.map((h) => {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    // @db.Time(0) values are stored at UTC midnight; on a PHT server
    // `.getHours()` returns the local hour (UTC + 8), which silently shifts
    // any slot hour < 8 into the wrong range. Use `.getUTCHours()` so the
    // value matches the PHT-anchored hour convention used elsewhere
    // (e.g. `getHourPht` in lib/operating-hours).
    const isBlocked = blockedTimes.includes(timeStr);
    const isBooked = bookings.some((booking) => {
      const bookingStart = booking.startTime.getUTCHours();
      const bookingEnd = booking.endTime.getUTCHours();
      return h >= bookingStart && h < bookingEnd;
    });

    return { time: timeStr, available: !isBooked && !isBlocked };
  });

  return slots;
```

This iterates only the hours admin configured. For Court 2 / Thursday with admin's `[2, 8, 9, ..., 22]`, it returns exactly those 16 slots — no phantom hours 3, 4, 5, 6, 7.

The `openHour`/`closeHour` variables become unused. Remove them.

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors.

- [ ] **Step 4: Manual verification (USER)**

> **Manual step (USER):** Open `/courts/c37d7d41-7282-4904-890c-be826f64550d` (Court 2 - Standard). Pick any **Thursday**.
>
> Expected slot buttons (in order): `02:00`, `08:00`, `09:00`, `10:00`, `11:00`, `12:00`, `13:00`, `14:00`, `15:00`, `16:00`, `17:00`, `18:00`, `19:00`, `20:00`, `21:00`, `22:00` (16 total).
>
> NOT expected (phantom hours that were showing before): `03:00`, `04:00`, `05:00`, `06:00`, `07:00`.
>
> Also verify on `/cashier/pos` after selecting Court 2 / Thursday that the same 16 slots appear.

- [ ] **Step 5: Commit**

```bash
git add services/booking-service.ts
git commit -m "fix(booking-service): iterate configured operating hours, not continuous range"
```

---

## Self-Review

**1. Spec coverage:**
- Public slot list matches admin config ✓ Task 2 Step 2
- Phantom hours (3-7 for Court 2 / Thursday) disappear ✓ Task 2 Step 2
- Cashier flow unaffected (uses its own `TimeSlotPicker` with explicit `availableHours` parameter) ✓ no cashier code touched

**2. Placeholder scan:** No `TBD`, `TODO`, or vague instructions. Both code blocks are concrete replacements.

**3. Type consistency:**
- `OperatingHoursDTO.hours: number[]` added (sorted asc via Prisma `orderBy`) ✓
- `getAvailableSlotsForDate` returns `TimeSlot[]` whose `time` strings are zero-padded `'HH:00'` ✓
- `available` semantics unchanged ✓

**4. Side effects considered:**
- Other consumers of `OperatingHoursDTO`:
  - `findOperatingHoursForDay` is called from `getAvailableSlotsForDate`. The new `hours` field is consumed only in Task 2.
  - Search the codebase for any other consumer (`grep -rn "OperatingHoursDTO"`) and confirm they don't break.
- Admin operating-hours page uses a different DTO (writes via separate paths) — not affected.
- Cashier picker receives `availableHours: number[]` from its own service layer, not via this DTO directly — verify with grep before committing Task 2.

**5. Already-handled cases:**
- The DTO already loads `slots: { select: { hour: true } }` (Task 1 just exposes what was discarded).
- The DB schema already stores per-hour rows in `operating_hours_slot`.
- The `Booking.startTime` time-anchoring bug was fixed in commit `e0b3d2a` (separate concern).

**6. About the user's "all time" report:**
The user said they "see all time" on available slots. Specifically for Court 2 / Thursday, admin set `[2, 8–22]` (16 slots) but the UI showed 21 slots. The 5 extra were 03:00–07:00 — hours admin never configured. This plan fixes that.

---

Plan complete and saved to `docs/superpowers/plans/2026-08-13-fix-public-slot-list-to-match-admin-hours.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task with review
2. **Inline Execution** — execute in this session using executing-plans

Which approach?

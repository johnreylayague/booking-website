# Disable Past Time Slots — Booking Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Grey out and block clicks on time slots whose hour-of-day has already passed on the `/courts/[id]` booking panel — only when the user picks today's date.

**Architecture:** Pure UI tweak in a single client component. No service or data layer change. Compute "is this hour past right now in PHT?" per slot using the existing `isPastHour` / `getCurrentPhtHour` helpers in `utils/operating-hours-pht.ts` (the same helpers the cashier POS `TimeSlotPicker` already uses). Gate the check behind `isToday(selectedDate)` so future dates keep their full slot grid. Extend the existing `disabled` and `className` ternaries next to `!slot.available` — no new component, no new state.

**Tech Stack:** Next.js 16, React 19, shadcn/ui, date-fns, TypeScript.

**Spec:** `tmp/todo/notes.md` (Task 1 — "Disable past time slots on `/courts/[id]` booking panel").

## Global Constraints

- Use PHT for "now" — `getCurrentPhtHour()` returns the current PHT hour directly. Never add a manual `+8` offset; the helper handles it (`utils/operating-hours-pht.ts:18-20`).
- Prisma `@db.Time` columns return PHT-verbatim hours in `getUTCHours()` — do NOT add `+8` when reading slot times. `slot.time` is a string like `"09:00"`, so use `parseInt(slot.time.split(':')[0], 10)`.
- Follow `docs/notes/component-conventions.md`:
  - Imports grouped in one block; component-local interfaces stay above the component (already true here).
  - Always braces on `if` statements (enforced by Prettier default `curly`).
  - Trust the `TimeSlot` DTO — don't defensively re-parse `slot.time` beyond `split(':')`.
- Follow `docs/notes/layered-architecture.md` — Task 1 is pure UI, so the page→service→data rule isn't triggered. No new files in `services/` or `data/`.
- Follow the precedent in `docs/superpowers/plans/2026-08-24-customer-bookings-cancel-button.md` — atomic single-file modification; verification via `npx tsc --noEmit` + `npm run lint` + manual visual check.
- No `useMemo` for `nowPhtHour`. Slots re-fetch only on date change; recomputing per render is cheap and keeps the component simple.

---

## File Structure

| File                                                            | Change | Responsibility                                                                                              |
| --------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| `app/(public)/courts/[id]/_components/booking-panel-client.tsx` | Modify | Compute per-slot `isPast`, extend `disabled` + className ternaries, guard `handleSlotToggle`.               |
| _(no new files)_                                                | —      | Reuse `isPastHour` / `getCurrentPhtHour` from `utils/operating-hours-pht.ts` and `isToday` from `date-fns`. |

The change stays in one file because:

- The `TimeSlot` data is already shaped server-side; the client only renders it.
- The cashier POS precedent (`app/(protected)/cashier/pos/_components/time-slot-picker.tsx`) does exactly this in one component.

---

### Task 1: Disable past time slots on the booking panel

**Files:**

- Modify: `app/(public)/courts/[id]/_components/booking-panel-client.tsx` (imports at lines 9-40; `handleSlotToggle` at lines 106-135; slot loop at lines 272-291)

**Interfaces:**

- Consumes:
  - `TimeSlot` from `@/services/booking-service.ts` — has `time: string` (e.g. `"09:00"`) and `available: boolean`. No new fields needed.
  - `selectedDate: Date | undefined` from `watch('date')` (line 78).
  - `isPastHour(hour, nowHour): boolean` from `@/utils/operating-hours-pht` (line 44 of that file).
  - `getCurrentPhtHour(): number` from `@/utils/operating-hours-pht` (line 18).
  - `isToday(date): boolean` from `date-fns` (already imports `format` on line 18).
- Produces:
  - A slot loop where past-hour buttons are `disabled`, have the muted past-slot styling (same className string the cashier POS uses for `isPast`), and ignore clicks.

**Why this task shape:** The original todo at `tmp/todo/notes.md:5-16` lists exactly these three edits (per-slot `isPast` computation, disable rendering, skip click handler) and explicitly notes "pure UI in the client component. No server change." Folding them into one task is the right granularity — they're inseparable: a slot is either rendered disabled AND skips the handler, or neither.

- [ ] **Step 1: Add the imports**

Open `app/(public)/courts/[id]/_components/booking-panel-client.tsx`. The import block spans lines 1-40. Add the two missing imports:

- Inside the `date-fns` import on line 18, add `isToday`:
  ```ts
  import { format, isToday } from 'date-fns';
  ```
- Add a new import line after the `formatPeso` import (line 19), grouped with the other `@/utils/...` imports:
  ```ts
  import { getCurrentPhtHour, isPastHour } from '@/utils/operating-hours-pht';
  ```

Both imports are existing exports — no new files needed. `getCurrentPhtHour` and `isPastHour` are both defined in `utils/operating-hours-pht.ts` (lines 18 and 44 respectively).

- [ ] **Step 2: Compute `nowPhtHour` once per render**

Just before the slot loop (currently at line 272), inside the existing `{selectedDate && slots.length > 0 && (...)}` block, add the `nowPhtHour` constant. Place it immediately after the opening `<>` fragment on line 268 and before the `<div className="space-y-2">` on line 269, so it lives next to its only consumer:

```tsx
{selectedDate && slots.length > 0 && (
  <>
    {(() => {
      const nowPhtHour = getCurrentPhtHour();
      const pastSlotsToday = isToday(selectedDate);
      return null;
    })()}
    <div className="space-y-2">
```

Wait — that IIFE pattern is ugly. Cleaner: hoist the constant outside the JSX. Add this line right after `const selectedDate = watch('date');` (line 78):

```ts
const selectedDate = watch('date');
const nowPhtHour = getCurrentPhtHour();
```

Then keep `isToday(selectedDate)` evaluation inline at the slot loop (single call per render, no memoization).

Remove the IIFE block — it's only shown above to demonstrate what NOT to ship.

The final state has these two lines together near the top of the function body:

```ts
const selectedDate = watch('date');
const nowPhtHour = getCurrentPhtHour();
```

- [ ] **Step 3: Guard `handleSlotToggle` against past slots**

Replace `handleSlotToggle` (lines 106-135) so the early-return covers past slots in addition to unavailable ones:

```ts
const handleSlotToggle = (slot: TimeSlot) => {
  if (!slot.available) {
    return;
  }
  const slotHour = Number(slot.time.split(':')[0]);
  if (
    selectedDate &&
    isToday(selectedDate) &&
    isPastHour(slotHour, nowPhtHour)
  ) {
    return;
  }

  setSelectedSlots((prev) => {
    const times = prev.map((s) => s.time);
    const isSelected = times.includes(slot.time);

    if (isSelected) {
      return prev.filter((s) => s.time !== slot.time);
    }

    if (prev.length === 0) {
      return [slot];
    }

    const min = Math.min(...prev.map((s) => Number(s.time.split(':')[0])));
    const max = Math.max(...prev.map((s) => Number(s.time.split(':')[0])));

    if (slotHour === min - 1) {
      return [...prev, slot].sort((a, b) => a.time.localeCompare(b.time));
    }
    if (slotHour === max + 1) {
      return [...prev, slot].sort((a, b) => a.time.localeCompare(b.time));
    }
    return [slot];
  });
};
```

The existing function already computes `slotHour` inside the `setSelectedSlots` callback (line 125). Hoist it to the function top so both the past check and the existing range logic share it. The braces on each `if` are mandatory (component convention #5).

- [ ] **Step 4: Render past slots as disabled + muted**

Replace the slot-loop body (lines 272-291) so each slot computes its own `isPast` and renders accordingly:

```tsx
{
  slots.map((slot) => {
    const slotHour = Number(slot.time.split(':')[0]);
    const isPast = isToday(selectedDate) && isPastHour(slotHour, nowPhtHour);
    const isDisabled = !slot.available || isPast;

    return (
      <Button
        key={slot.time}
        variant={selectedSlotTimes.has(slot.time) ? 'default' : 'outline'}
        size="sm"
        disabled={isDisabled}
        className={
          !slot.available
            ? 'border-border/50 bg-muted/50 text-muted-foreground line-through cursor-not-allowed'
            : isPast
              ? 'border-border/50 bg-muted/30 text-muted-foreground/70 cursor-not-allowed'
              : ''
        }
        onClick={handleSlotToggle.bind(null, slot)}
      >
        {slot.time}
      </Button>
    );
  });
}
```

The `isPast` className mirrors the cashier POS past-slot styling exactly (`app/(protected)/cashier/pos/_components/time-slot-picker.tsx:64-67`) — same border, muted background, muted text, `cursor-not-allowed`. The `!slot.available` className stays as-is because that branch also adds `line-through`, which past slots should NOT have (a past slot isn't booked — it just started).

- [ ] **Step 5: Run typecheck**

Run: `npx tsc --noEmit`
Expected: exit 0, no output.

`getCurrentPhtHour` returns `number`; `isPastHour(hour, nowHour)` accepts two numbers and returns `boolean`. `isToday(date)` from `date-fns` accepts a `Date`. `selectedDate` is `Date | undefined`, so the `selectedDate && isToday(selectedDate)` short-circuit keeps TS happy.

- [ ] **Step 6: Run lint on the changed file**

Run: `npm run lint 2>&1 | grep "booking-panel-client"`
Expected: no output. The file should pass without warnings.

The two braces-everywhere `if` statements (`handleSlotToggle` guards + the nested ternary className) match Prettier's default `curly` setting and `eslint-config-next`. No unused imports — `isToday` is used at the slot loop, `getCurrentPhtHour` / `isPastHour` are used in both `handleSlotToggle` and the slot loop.

- [ ] **Step 7: Visual check (manual)**

1. Start the dev server: `npm run dev`
2. Open `http://localhost:3000/courts/<some-uuid>` in a browser (any court with operating hours covering the current hour).
3. Pick today's date in the Calendar.
4. Confirm: slots whose hour has already passed (relative to your wall clock) appear with the muted past-slot styling (no line-through, slightly different grey than unavailable slots) and clicking them does nothing.
5. Confirm: slots whose hour is in the future today render normally and click selects them.
6. Pick tomorrow's date. Confirm: NO slots appear as past (the full grid is interactive).
7. Pick yesterday's date — the Calendar should refuse (existing `pastDate` guard on line 262).

- [ ] **Step 8: Commit**

```bash
git add "app/(public)/courts/[id]/_components/booking-panel-client.tsx"
git commit -m "feat(booking-panel): disable past time slots on /courts/[id]"
```

---

## Self-Review

**1. Spec coverage:** The todo (`tmp/todo/notes.md` Task 1) requires:

- Compute `isPast` per slot using PHT-adjusted comparison → Step 2 + Step 4 (`getCurrentPhtHour` + `isPastHour`).
- Render past slots as disabled → Step 4 (`disabled={isDisabled}` + past className).
- Skip click/select handler when past → Step 3 (early-return in `handleSlotToggle`).
- Verify with a passed-hour slot → Step 7 (manual visual check).

All four covered.

**2. Placeholder scan:** No "TBD", "TODO", "implement later", "similar to Task N", or missing code blocks. Every step shows actual code or exact command output to expect.

**3. Type consistency:**

- `getCurrentPhtHour(): number` — used in Step 2 (`nowPhtHour`) and Step 3 / Step 4 (`isPastHour(slotHour, nowPhtHour)`). Consistent.
- `isPastHour(hour: number, nowPhtHour: number): boolean` — Step 3 and Step 4 both pass `(slotHour, nowPhtHour)`. Consistent.
- `slotHour` — computed once in Step 3 (hoisted) and once in Step 4 (per-slot, in the loop). Both use `Number(slot.time.split(':')[0])` matching the existing pattern at line 123-125.
- `selectedDate: Date | undefined` — gated with `selectedDate && isToday(selectedDate)` in Step 3 and `isToday(selectedDate)` in Step 4 (the slot loop only renders inside `{selectedDate && slots.length > 0 && (...)}` at line 267, so TS narrows it to `Date` for Step 4 — but the `isToday` short-circuit is defensive and matches the spec text "when the user picks today's date").

**One note on Step 2:** the initial IIFE draft shown inside the step is explicitly marked "do NOT ship" with a removal instruction — it's there to explain the rejection of that pattern, not to be coded. The final state of the file has `nowPhtHour` hoisted to line 79 alongside `selectedDate`, no IIFE.

---

Plan complete and saved to `docs/superpowers/plans/2026-08-24-courts-past-time-slots.md`. Two execution options:

1. **Subagent-Driven (recommended)** — I dispatch a fresh subagent per task, review between tasks, fast iteration.
2. **Inline Execution** — Execute tasks in this session using executing-plans, batch execution with checkpoints.

Which approach?

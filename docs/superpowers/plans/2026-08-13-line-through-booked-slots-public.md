# Apply Line-Through to Disabled Booked Slots on /courts/[id] — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the "Available Time Slots" buttons on `/courts/[id]` visually match the cashier flow when they are disabled for already-booked hours — specifically, render with a line-through through the text instead of just faded opacity.

**Root cause:** `components/shared/booking-panel-client.tsx:286` renders the time-slot buttons with `disabled={!slot.available}` and `className={!slot.available ? 'opacity-50' : ''}`. The `opacity-50` style alone is too subtle — users report the slots look the same as available ones. The cashier `time-slot-picker.tsx:90` uses `'line-through'` styling for booked hours, which is the visual cue users expect. The two flows should be consistent.

**Architecture:** Single-file change in `components/shared/booking-panel-client.tsx`. Replace the `opacity-50` opacity fade with a cashier-style muted + `line-through` style for unavailable slots. Keep `disabled` so clicks still don't register (existing behavior). No server-side or DTO changes — the data is already correct after the prior fix to `findConfirmedBookingsForCourtDate`.

**Tech Stack:** Next.js 16 (App Router), React, Tailwind CSS, TypeScript, shadcn/ui `Button`.

## Global Constraints

- **Visual parity with cashier**: Booked slots on `/courts/[id]` should look identical to booked slots in `app/(protected)/cashier/pos/_components/time-slot-picker.tsx:90` (`bg-muted/50`, `text-muted-foreground`, `line-through`, `cursor-not-allowed`).
- **Do NOT remove the slot**: The button must remain visible (not be deleted from the grid). A future feature might show a tooltip or a "Booked" badge; the slot must occupy its space.
- **Keep `disabled`**: Click handler `handleSlotToggle` already short-circuits on `!slot.available` at line 121, but `disabled` on the `<Button>` provides defense-in-depth and accessibility.
- **Only modify the unavailable-state styling**: Don't change the selected or available variants.

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `components/shared/booking-panel-client.tsx` | Modify | Replace `opacity-50` with cashier-style `line-through` styling for unavailable slot buttons |

---

### Task 1: Add line-through style to unavailable slot buttons

**Files:**
- Modify: `components/shared/booking-panel-client.tsx:280-294` (the `slots.map(...)` block in `BookingPanelClient`)

**Interfaces:**
- Consumes: `slot.available: boolean` from `TimeSlot[]` (already populated by `getAvailableSlotsForDate`)
- Produces: A `<Button>` whose unavailable variant matches the cashier's `time-slot-picker.tsx:90` styling

- [ ] **Step 1: Read the current slot-button block**

Read `components/shared/booking-panel-client.tsx:280-294`.

Current code:

```tsx
{slots.map((slot) => {
  return (
    <Button
      key={slot.time}
      variant={
        selectedSlotTimes.has(slot.time) ? 'default' : 'outline'
      }
      size="sm"
      disabled={!slot.available}
      className={!slot.available ? 'opacity-50' : ''}
      onClick={handleSlotToggle.bind(null, slot)}
    >
      {slot.time}
    </Button>
  );
})}
```

- [ ] **Step 2: Replace the unavailable className with cashier-style classes**

In `components/shared/booking-panel-client.tsx:280-294`, change the `className` line so that the unavailable variant uses `line-through` + cashier's muted colors instead of just `opacity-50`:

```tsx
{slots.map((slot) => {
  return (
    <Button
      key={slot.time}
      variant={
        selectedSlotTimes.has(slot.time) ? 'default' : 'outline'
      }
      size="sm"
      disabled={!slot.available}
      className={
        !slot.available
          ? 'border-border/50 bg-muted/50 text-muted-foreground line-through cursor-not-allowed'
          : ''
      }
      onClick={handleSlotToggle.bind(null, slot)}
    >
      {slot.time}
    </Button>
  );
})}
```

Key changes:
- Drop `opacity-50` (too subtle)
- Add `border-border/50` (cashier parity)
- Add `bg-muted/50` (cashier parity — distinct gray fill)
- Add `text-muted-foreground` (cashier parity — gray text)
- Add `line-through` (the user's explicit request: "disabled button with line through text")
- Add `cursor-not-allowed` (cashier parity)

**Note:** The `outline` variant sets its own border/bg; those classes will win via Tailwind's last-defined-wins rule inside `cn()`. shadcn's `Button` uses `clsx` + `tailwind-merge` which dedupes conflicting utilities, so the cashier-style classes will override the `outline` defaults for `border-border/50` and `bg-muted/50`. If `tailwind-merge` doesn't resolve the conflict cleanly, fall back to overriding via inline `style` or accept whatever the merge yields — visual will still be `line-through`, which is the user's main request.

- [ ] **Step 3: Verify typecheck**

Run: `npx tsc --noEmit`
Expected: zero errors. The change is a string replacement inside a `className` expression.

- [ ] **Step 4: Manual verification (USER)**

> **Manual step (USER):** Open `/courts/4706dfd0-a33a-46b4-84da-7576fd54411e` (Court 1 - Main). Pick **August 13** in the date picker.
>
> Expected:
> - **18:00** button: gray fill, gray text, **line through "18:00"**, not clickable
> - **19:00** button: same disabled styling with line through (multiple active bookings cover it)
> - **20:00** button: same disabled styling (CA-2026-000022 covers 18:00–20:00)
> - **21:00** button: same disabled styling (CA-2026-000023 covers 21:00–22:00)
> - **22:00** button: enabled (no active booking)
> - Other hours: enabled, clickable
>
> Verify visually matches the cashier flow on `/cashier/pos`.

- [ ] **Step 5: Commit**

```bash
git add components/shared/booking-panel-client.tsx
git commit -m "fix(courts/[id]): line-through unavailable slot buttons (parity with cashier)"
```

---

## Self-Review

**1. Spec coverage:**
- Line-through styling on unavailable slots ✓ Task 1 Step 2
- Slot remains visible (not deleted) ✓ Task 1 Step 2 — `disabled` only, no `null` return
- Click remains non-functional ✓ Task 1 Step 2 — `disabled` attribute preserved; `handleSlotToggle` also short-circuits at line 121

**2. Placeholder scan:** No `TBD`, `TODO`, or vague instructions. Code block contains exact replacement.

**3. Type consistency:**
- `TimeSlot` type unchanged ✓
- `slot.available: boolean` interface unchanged ✓
- `handleSlotToggle(slot)` signature unchanged ✓
- `disabled={!slot.available}` preserved ✓

**4. Side effects considered:**
- `selectedSlotTimes.has(slot.time)` — selection check still gates the `default` vs `outline` variant. A disabled slot cannot be selected (the `handleSlotToggle` early-returns on `!slot.available`), so `selectedSlotTimes` will never include a disabled slot — the `default` variant never fires on disabled slots.
- The cashier uses an in-house `<button>` not shadcn `<Button>`. shadcn `<Button variant="outline">` has its own border + bg defaults. The override may need `cn(...)` with `tailwind-merge` to win cleanly. Step 2's Note explains the fallback if visual doesn't match exactly.

**5. Already-handled cases:**
- Server now returns correct data (prior `findConfirmedBookingsForCourtDate` fix) ✓
- `disabled` attribute prevents clicks ✓
- `handleSlotToggle` early-returns on `!slot.available` ✓
- Only the **visual styling** is missing.

**6. About the "05:00 still clickable" user report:**
The user reported 05:00 was still clickable after the prior fix. Database inspection showed there is **no booking at 05:00** on Court 1 — the most recent booking on Court 1 is CA-2026-000023 (21:00–22:00). So 05:00 being clickable was **correct behavior**; the user may have confused the page/court or the booking never completed.
After this plan, if the user truly has a booking at 05:00, that hour will now show with line-through. If they still see 05:00 clickable AND with no line-through, then no booking exists and the visual change is irrelevant to that specific slot.

---

Plan complete and saved to `docs/superpowers/plans/2026-08-13-line-through-booked-slots-public.md`. Two execution options:

1. **Subagent-Driven (recommended)** — fresh subagent per task with review
2. **Inline Execution** — execute in this session using executing-plans

Which approach?

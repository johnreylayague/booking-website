# Cashier POS Operating Hours Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. For code tasks, spawn the `function-author` agent with the relevant file paths, interfaces, and step code.

**Goal:** Make `/cashier/pos` follow operating hours end-to-end — server rejects out-of-hours writes, UI surfaces the window, blocks invalid clicks, and disables past hours.

**Architecture:** Add a server-side guard in `createCashierBooking` via a new `ActionResult.OUT_OF_HOURS` variant, backed by a new `lib/operating-hours.ts` helper. UI wires past-hour disabling, operating-range display, and a closed-now banner through `CashierDashboardClient` → `TimeSlotPicker` + `CourtGrid`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Prisma, Zod, shadcn/ui, sonner toasts.

**Spec:** `docs/superpowers/specs/2026-08-12-cashier-pos-operating-hours-design.md`

---

## Global Constraints

- **Timezone:** UTC for all `dayOfWeek` and hour comparisons — matches `data/cashier-booking-dto.ts:56` (`getUTCDay()`) and `court-grid.tsx:19-39` (`getUTCHours()`).
- **Idempotency:** existing P2002 replay path at `actions/cashier-booking-actions.ts:309-325` is unchanged; out-of-hours check sits **inside** the transaction so it runs on first write, not on replay.
- **Cashier actions deliberately omit UNAUTHORIZED/FORBIDDEN** (per `actions/cashier-booking-actions.ts:1-4`). Add `OUT_OF_HOURS` following the same convention.
- **No commits unless asked.** Run `npm run lint` and `npm run build` only.
- **No PII, no hardcoded credentials.**

---

## Task 1: Add `OUT_OF_HOURS` to `ActionResult`

**Files:**
- Modify: `lib/utils/action-result.ts:11-18`

**Interfaces:**
- Consumes: nothing
- Produces: `ActionResult.OUT_OF_HOURS = 'out_of_hours'`

- [ ] **Step 1: Add the key**

Insert `OUT_OF_HOURS: 'out_of_hours'` between `CONFLICT` and `UNEXPECTED` in the `ActionResult` const:

```ts
export const ActionResult = {
  SUCCESS: 'success',
  VALIDATION: 'validation',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  CONFLICT: 'conflict',
  OUT_OF_HOURS: 'out_of_hours',
  UNEXPECTED: 'unexpected',
} as const;
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean (the new key is additive; the type widens automatically).

---

## Task 2: Widen `CreateCashierBookingResult`

**Files:**
- Modify: `lib/schemas/cashier-booking-schema.ts:61-65`

**Interfaces:**
- Consumes: `ActionResult.OUT_OF_HOURS` (from Task 1)
- Produces: `| { type: typeof ActionResult.OUT_OF_HOURS; message: string }` added to the union

- [ ] **Step 1: Add the new variant**

In `CreateCashierBookingResult` (after the `CONFLICT` arm, before `UNEXPECTED`):

```ts
export type CreateCashierBookingResult =
  | { type: typeof ActionResult.SUCCESS; booking: { referenceNumber: string; uuid: string; total: number } }
  | { type: typeof ActionResult.VALIDATION; message: string; errors: CreateCashierBookingErrors }
  | { type: typeof ActionResult.CONFLICT; message: string; conflictingHours?: string[] }
  | { type: typeof ActionResult.OUT_OF_HOURS; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 3: Create `lib/operating-hours.ts`

**Files:**
- Create: `lib/operating-hours.ts`

**Interfaces:**
- Consumes: `prisma` from `@/lib/prisma`
- Produces:
  - `type OperatingHoursWindow = { closed: boolean; openHour: number; closeHour: number }`
  - `getOperatingHoursForUtcDay(courtId: number, utcDayOfWeek: number): Promise<OperatingHoursWindow | null>`
  - `isWithinOperatingHours(oh: OperatingHoursWindow, startHour: number, endHour: number): boolean`
  - `isPastHour(hour: number, nowUtcHour: number): boolean`

- [ ] **Step 1: Write the file**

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
): Promise<OperatingHoursWindow | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek: utcDayOfWeek },
    select: { closed: true, openTime: true, closeTime: true },
  });
  if (!row) return null;
  return {
    closed: row.closed,
    openHour: row.openTime.getUTCHours(),
    closeHour: row.closeTime.getUTCHours(),
  };
}

export function isWithinOperatingHours(
  oh: OperatingHoursWindow,
  startHour: number,
  endHour: number
): boolean {
  if (oh.closed) return false;
  return startHour >= oh.openHour && endHour <= oh.closeHour;
}

export function isPastHour(hour: number, nowUtcHour: number): boolean {
  return hour < nowUtcHour;
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 4: Add operating-hours guard in `createCashierBooking`

**Files:**
- Modify: `actions/cashier-booking-actions.ts` — add imports + guard inside transaction + OUT_OF_HOURS branch + pad2 helper

**Interfaces:**
- Consumes:
  - `getOperatingHoursForUtcDay`, `isWithinOperatingHours` from `@/lib/operating-hours` (Task 3)
  - `ActionResult.OUT_OF_HOURS` (Task 1)
  - `startTime`/`endTime` already computed at lines 204-205
- Produces: new `OUT_OF_HOURS` branch returning one of four messages

- [ ] **Step 1: Add imports**

Add to the imports block (after line 27):

```ts
import {
  getOperatingHoursForUtcDay,
  isWithinOperatingHours,
  isPastHour,
} from '@/lib/operating-hours';
```

- [ ] **Step 2: Add pad2 helper**

Add near the top of the file (e.g. after imports, before the first function):

```ts
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
```

- [ ] **Step 3: Add the guard inside the transaction**

After the profile lookup block (lines 196-198) and before the overlap scan (line 207), insert:

```ts
// Operating-hours guard (UTC day/hour, matching the cashier DTO).
const dateObj = new Date(`${parsed.data.date}T00:00:00Z`);
const utcDayOfWeek = dateObj.getUTCDay();
const oh = await getOperatingHoursForUtcDay(court.id, utcDayOfWeek);
const startH = startTime.getUTCHours();
const endH = endTime.getUTCHours();
const nowUtcHour = new Date().getUTCHours();
const isOhMissing = !oh;
const isOhClosed = oh?.closed ?? false;
const isOutsideRange = oh ? !isWithinOperatingHours(oh, startH, endH) : false;
const isPast = startH < nowUtcHour;
if (isOhMissing || isOhClosed || isOutsideRange || isPast) {
  return { kind: 'OUT_OF_HOURS' as const };
}
```

- [ ] **Step 4: Add the OUT_OF_HOURS outer branch**

After the `INSUFFICIENT_CASH` branch (around line 297, before `revalidatePath('/booking')`), add:

```ts
if (result.kind === 'OUT_OF_HOURS') {
  const message = isOhMissing
    ? 'No operating hours are configured for this court today.'
    : isOhClosed
      ? 'This court is closed today.'
      : isPast
        ? 'Cannot book hours that have already passed.'
        : `Bookings must be within operating hours (${pad2(oh!.openHour)}:00–${pad2(oh!.closeHour)}:00).`;
  return { type: ActionResult.OUT_OF_HOURS, message };
}
```

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit 2>&1 | head -30`
Expected: clean.

---

## Task 5: Wire `OUT_OF_HOURS` in `CashierDashboardClient`

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx:188-209`

**Interfaces:**
- Consumes: `ActionResult.OUT_OF_HOURS` (Task 1); `showErrorToast`, `router.refresh()` (already imported/used)
- Produces: toast + cleared selection + router.refresh()

- [ ] **Step 1: Add the OUT_OF_HOURS result branch**

In `handleConfirm`, after the `CONFLICT` branch (around line 202) and before the closing `} catch`, add:

```ts
} else if (result.type === ActionResult.OUT_OF_HOURS) {
  showErrorToast(result.message);
  setSelectedHours([]);
  router.refresh();
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 6: Add `pastHours` prop to `TimeSlotPicker`

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` — Props (L12-21), SlotButton (L68-127), slot construction (L145-165)

**Interfaces:**
- Consumes: `pastHours?: Set<number>` from parent
- Produces: hour buttons with `isPast` visual state, disabled click, and "Past" tooltip

- [ ] **Step 1: Extend Props**

Add `pastHours?: Set<number>` to the Props type:

```ts
type Props = {
  courtUuid: string;
  courtName: string;
  openHour: number;
  closeHour: number;
  bookedHours: Set<number>;
  blockedHours: Set<number>;
  pastHours?: Set<number>;  // UTC hours that have already started today
  selectedHours: number[];
  onChange: (hours: number[]) => void;
};
```

- [ ] **Step 2: Add `isPast` to SlotButton**

Add `isPast: boolean` to the SlotButton destructuring:

```ts
function SlotButton({
  hour,
  isSelected,
  isBooked,
  isBlocked,
  isPast,
  onClick,
  testId,
}: {
  hour: number;
  isSelected: boolean;
  isBooked: boolean;
  isBlocked: boolean;
  isPast: boolean;
  onClick: () => void;
  testId: string;
}) {
  const isDisabled = isBooked || isBlocked || isPast;
```

Add the past visual style (treat past like blocked visually):

```ts
        isPast &&
          !isBooked &&
          !isBlocked &&
          'cursor-not-allowed border-border/50 bg-muted/30 text-muted-foreground/70',
```

Add the tooltip wrap for past hours (after the `isBlocked` check, before `return button`):

```ts
  if (isPast && !isBooked && !isBlocked) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="block">{button}</span>} />
        <TooltipContent>
          <p>Past</p>
        </TooltipContent>
      </Tooltip>
    );
  }
```

- [ ] **Step 3: Pass `isPast` when constructing slots**

In the slot map (around line 152), add:

```ts
const isPast = (pastHours ?? new Set()).has(hour);
return (
  <SlotButton
    key={hour}
    hour={hour}
    isSelected={isSelected}
    isBooked={isBooked}
    isBlocked={isBlocked}
    isPast={isPast}
    testId={`cashier-hour-slot-${courtUuid}-${hour}`}
    onClick={() => handleClick(hour)}
  />
);
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 7: Show operating range in picker header

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/time-slot-picker.tsx:175-181`

**Interfaces:**
- Consumes: existing `openHour`/`closeHour` props
- Produces: subtitle "Open today HH:00 – HH:00 · click consecutive hours to build a booking range."

- [ ] **Step 1: Replace the subtitle**

```tsx
<p className="mt-1 text-xs text-muted-foreground">
  Open today {pad(openHour)}:00 – {pad(closeHour)}:00 · click consecutive hours to build a booking range.
</p>
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 8: Wire `pastHours` + `allClosedNow` banner in `CashierDashboardClient`

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx` — derived state (after L84) + JSX (around L217)

**Interfaces:**
- Consumes: `operatingHours` already at line 86; `snapshot.courts`
- Produces: `pastHours: Set<number>` (memo) + `allClosedNow: boolean` (memo) + banner JSX + `pastHours` prop to picker

- [ ] **Step 1: Add the memos**

After the existing `blockedHours` memo (around line 84), add:

```ts
const nowUtcHour = new Date().getUTCHours();
const pastHours = useMemo(() => {
  const set = new Set<number>();
  for (let h = 0; h < nowUtcHour; h++) set.add(h);
  return set;
}, [nowUtcHour]);

const allClosedNow = useMemo(() => {
  if (snapshot.courts.length === 0) return false;
  return snapshot.courts.every((c) => {
    const oh = c.operatingHours[0];
    if (!oh || oh.closed) return true;
    const open = oh.openTime.getUTCHours();
    const close = oh.closeTime.getUTCHours();
    return nowUtcHour < open || nowUtcHour >= close;
  });
}, [snapshot.courts, nowUtcHour]);
```

- [ ] **Step 2: Add banner above CourtGrid**

Just above `<CourtGrid />` (around line 224), add:

```tsx
{allClosedNow && (
  <div
    data-testid="cashier-all-closed-banner"
    className="rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground"
  >
    All courts are currently outside operating hours. New bookings will be
    rejected until the venue opens.
  </div>
)}
```

- [ ] **Step 3: Pass `pastHours` to TimeSlotPicker**

In the `<TimeSlotPicker>` JSX (around line 237), add:

```tsx
pastHours={pastHours}
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 9: Disable court cards outside hours in `deriveStatus`

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/court-grid.tsx:9-46`

**Interfaces:**
- Consumes: `now: Date` (already a parameter), `open`/`close`/`oh` (already computed)
- Produces: `'maintenance'` status when `now` is outside `[openHour, closeHour)`

- [ ] **Step 1: Add the closed-now branch**

After the `if (!oh || oh.closed) return 'maintenance';` check (line 17), insert:

```ts
const nowHour = now.getUTCHours();
if (!oh.closed && (nowHour < open || nowHour >= close)) return 'maintenance';
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit 2>&1 | head -20`
Expected: clean.

---

## Task 10: Validate build

- [ ] **Step 1: Run lint**

Run: `npm run lint 2>&1 | tail -30`
Expected: no new errors.

- [ ] **Step 2: Run build**

Run: `npm run build 2>&1 | tail -50`
Expected: TypeScript compiles cleanly.

---

## Self-Review

**Spec coverage:**

| Spec requirement | Task |
|---|---|
| New `OUT_OF_HOURS` variant on `ActionResult` | 1 |
| Widen `CreateCashierBookingResult` | 2 |
| Server guard inside transaction | 4 |
| Four error messages per condition | 4 |
| `lib/operating-hours.ts` helper | 3 |
| Disable past hours in `TimeSlotPicker` | 6 |
| Show range in picker header | 7 |
| Wire `pastHours` + banner from dashboard | 8 |
| `OUT_OF_HOURS` client branch | 5 |
| Court cards disabled outside hours | 9 |
| Build validation | 10 |

All spec requirements covered. Out-of-scope items (customer path, TZ split, period buckets, seed, invariant) are explicitly excluded.

**Placeholder scan:** No TBD/TODO. All steps show exact code or commands.

**Type consistency:** `OperatingHoursWindow`, `getOperatingHoursForUtcDay`, `isWithinOperatingHours`, `isPastHour`, `pastHours`, `allClosedNow`, `ActionResult.OUT_OF_HOURS` all defined exactly once and used consistently.

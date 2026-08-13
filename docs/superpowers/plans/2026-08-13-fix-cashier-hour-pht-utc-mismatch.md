# Fix Cashier Hour PHT/UTC Mismatch — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop the off-by-+8-hour UI bug where a booking at PHT 22:00 on `/cashier/pos` shows hour 06:00 as booked/struck-through instead of 22:00.

**Root cause:** `getHourPht(d: Date)` in `lib/operating-hours.ts:6-8` does `(d.getUTCHours() + 8) % 24`. This is correct when `d` is a real wall-clock `new Date()` (UTC→PHT), but **wrong** when `d` is a `Date` returned by Prisma from a `@db.Time` column. Prisma maps `@db.Time(0)` to a `Date` whose UTC fields carry the PHT hour verbatim (e.g. PHT 22:00 → `Date('1970-01-01T22:00:00.000Z')`). Adding +8 then shifts the hour to 06:00. The server-side code at `actions/cashier-booking-actions.ts:256-257` already correctly uses `.getUTCHours()` directly for this case — the convention is broken because `getHourPht` collides two semantics in one function.

**Architecture:** Split the dual-purpose `getHourPht` into two clearly-named helpers — `getHourPhtFromTime(d)` (reads stored PHT time from a Prisma `Date`, no conversion) and `getCurrentPhtHour()` (current real-world time, +8). Update all callers in `lib/operating-hours.ts`, `cashier-dashboard-client.tsx`, `court-grid.tsx`, and `cashier-booking-actions.ts` to use the right helper for the right input. Update `parsePhtTimeOfDay` consistently. Add a smoke test that exercises both helpers against known fixtures.

**Tech Stack:** Prisma 7.8 + MariaDB adapter, Next.js 16 server actions, TypeScript, Playwright E2E.

**Global Constraints:**
- Time is stored in MySQL `TIME` columns as **PHT** (Asia/Manila, UTC+8). Server reads it as `Date('1970-01-01T<HH:MM:SS>.000Z')`.
- Date is stored in MySQL `DATE` columns using UTC midnight (see `cashier-booking-actions.ts:236` for the convention).
- Run all `mysql_*` queries via the `mcp__mysql__*` MCP tools (no raw `mysql` CLI).
- Do not change production seed data; only the code that reads/interprets times.
- The cashier DTO filter (`status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED'`) must remain unchanged.

---

## File Structure

| File | Change | Responsibility |
|------|--------|----------------|
| `lib/operating-hours.ts` | Modify | Replace `getHourPht(d)` with two helpers — `getHourPhtFromTime(d)` and `getCurrentPhtHour()` |
| `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx` | Modify | Use `getHourPhtFromTime` for booking/blocked times; `getCurrentPhtHour` for `new Date()` |
| `app/(protected)/cashier/pos/_components/court-grid.tsx` | Modify | Same split |
| `actions/cashier-booking-actions.ts` | Modify | Use `getHourPhtFromTime` for `parsePhtTimeOfDay` results; `getCurrentPhtHour` if/when `now` is read |
| `scripts/test-get-hour-pht.ts` | Create | Smoke harness — run via `npx tsx`; covers both helpers with known fixtures |
| `tests/cashier-pos-hour-display.spec.ts` | Create | Playwright E2E — confirm 22:00 shows as booked (not 06:00) on Court 3 |

---

### Task 1: Add smoke harness for both hour helpers

**Why:** We need a fast, non-Playwright check that runs in <1s and prints whether `getHourPhtFromTime` returns 22 for a Prisma-style `Date('1970-01-01T22:00:00.000Z')` and `getCurrentPhtHour` returns the wall-clock PHT hour.

**Files:**
- Create: `scripts/test-get-hour-pht.ts`

**Interfaces:**
- Consumes: `getHourPhtFromTime`, `getCurrentPhtHour` from `@/lib/operating-hours` (these will be added in Task 2)
- Produces: exits with code 0 on pass, 1 on fail

- [ ] **Step 1: Create the harness file**

```ts
// scripts/test-get-hour-pht.ts
import { getHourPhtFromTime, getCurrentPhtHour } from '@/lib/operating-hours';

type Case = { name: string; got: number; want: number };
const cases: Case[] = [];

function check(name: string, got: number, want: number): void {
  cases.push({ name, got, want });
  const ok = got === want;
  // eslint-disable-next-line no-console
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}  got=${got}  want=${want}`);
}

// --- getHourPhtFromTime: reads PHT hour from Prisma @db.Time Date ---
// Prisma returns TIME '22:00:00' as Date('1970-01-01T22:00:00.000Z') —
// the UTC fields carry the PHT hour. No conversion needed.
check('PHT 22:00 → 22', getHourPhtFromTime(new Date('1970-01-01T22:00:00.000Z')), 22);
check('PHT 06:00 → 6', getHourPhtFromTime(new Date('1970-01-01T06:00:00.000Z')), 6);
check('PHT 00:00 → 0', getHourPhtFromTime(new Date('1970-01-01T00:00:00.000Z')), 0);
check('PHT 23:00 → 23', getHourPhtFromTime(new Date('1970-01-01T23:00:00.000Z')), 23);
check('PHT 23:59:59 → 23', getHourPhtFromTime(new Date('1970-01-01T23:59:59.000Z')), 23);

// --- getCurrentPhtHour: real wall-clock time, +8 from UTC ---
// The harness can only assert it returns a sensible hour (0..23) —
// exact value is wall-clock dependent.
const nowPht = getCurrentPhtHour();
const nowReasonable = nowPht >= 0 && nowPht <= 23;
cases.push({ name: 'nowPht in 0..23', got: nowPht, want: nowReasonable ? nowPht : -1 });
// eslint-disable-next-line no-console
console.log(`${nowReasonable ? 'PASS' : 'FAIL'} nowPht in 0..23  got=${nowPht}`);

// --- parsePhtTimeOfDay: should produce a Date whose UTC fields are PHT ---
// (round-trip check covers the parse path used by createCashierBooking)
import { parsePhtTimeOfDay } from '@/lib/operating-hours';
const parsed = parsePhtTimeOfDay('22:00');
check('parsePhtTimeOfDay 22:00 → 22', getHourPhtFromTime(parsed), 22);
check('parsePhtTimeOfDay 06:30 → 6', getHourPhtFromTime(parsePhtTimeOfDay('06:30')), 6);

const failed = cases.filter((c) => c.got !== c.want);
if (failed.length > 0) {
  // eslint-disable-next-line no-console
  console.error(`\n${failed.length} case(s) failed`);
  process.exit(1);
}
// eslint-disable-next-line no-console
console.log(`\nAll ${cases.length} cases passed`);
```

- [ ] **Step 2: Run the harness to confirm it fails**

Run: `npx tsx scripts/test-get-hour-pht.ts`
Expected: FAIL with "Cannot find module '@/lib/operating-hours'" or "getHourPhtFromTime is not a function" — the helper doesn't exist yet. This is the failing-test gate.

- [ ] **Step 3: Commit the harness**

```bash
git add scripts/test-get-hour-pht.ts
git commit -m "test: add harness for getHourPhtFromTime + getCurrentPhtHour"
```

---

### Task 2: Split `getHourPht` into two helpers

**Why:** The current `getHourPht(d: Date)` is dual-purpose and silently wrong for the Prisma `TIME` use case. Splitting makes the convention explicit and the callers unambiguous.

**Files:**
- Modify: `lib/operating-hours.ts:1-25`

**Interfaces:**
- Produces: `getHourPhtFromTime(d: Date): number` — returns `d.getUTCHours()` (Prisma `@db.Time` stores PHT hour in UTC fields; no conversion)
- Produces: `getCurrentPhtHour(): number` — returns `(new Date().getUTCHours() + 8) % 24` (real wall-clock UTC → PHT)
- Removes: `getHourPht` (all callers in later tasks must be updated)

- [ ] **Step 1: Replace the function block in `lib/operating-hours.ts`**

Replace this:
```ts
// PHT-aware helpers (safe in client and server)
export function getHourPht(d: Date = new Date()): number {
  return (d.getUTCHours() + 8) % 24;
}
```

With this:
```ts
// PHT-aware helpers (safe in client and server).

// Reads the PHT hour from a `Date` that was returned by Prisma from a
// `@db.Time` column. Prisma maps `@db.Time(0)` to a Date whose UTC fields
// carry the PHT hour verbatim (e.g. PHT 22:00 → Date('1970-01-01T22:00:00.000Z')).
// Do NOT add +8 — the hour is already in PHT.
export function getHourPhtFromTime(d: Date): number {
  return d.getUTCHours();
}

// Returns the current real-world hour in PHT (Asia/Manila). Use this for
// "now" calculations (past hours, current time comparisons). The host may
// be in any timezone, so we read UTC and shift +8.
export function getCurrentPhtHour(): number {
  return (new Date().getUTCHours() + 8) % 24;
}
```

- [ ] **Step 2: Run the harness to confirm it passes**

Run: `npx tsx scripts/test-get-hour-pht.ts`
Expected: All 7 cases pass, exit code 0.

- [ ] **Step 3: Verify the build still compiles**

Run: `npx tsc --noEmit`
Expected: Errors like "Module '@/lib/operating-hours' has no exported member 'getHourPht'" — that's expected, callers will be fixed in Tasks 3-5. The harness itself passes; the build errors are the next-task gate.

- [ ] **Step 4: Commit**

```bash
git add lib/operating-hours.ts
git commit -m "refactor(operating-hours): split getHourPht into two semantic helpers"
```

---

### Task 3: Update `cashier-dashboard-client.tsx` callers

**Why:** This is the file that renders the `/cashier/pos` slot grid. The `bookedHours`/`blockedHours` loops currently pass Prisma `Date` objects into `getHourPht`, producing the bug. `pastHours` uses `getHourPht()` (no arg) → real wall-clock, must use `getCurrentPhtHour()`.

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx:13,67-92`

**Interfaces:**
- Consumes: `getHourPhtFromTime` for `b.startTime`/`b.endTime`/`b.time` (Prisma TIME values)
- Consumes: `getCurrentPhtHour` for the unparametered "now" call at line 87

- [ ] **Step 1: Update the import**

Replace:
```ts
import { getHourPht } from '@/lib/operating-hours';
```

With:
```ts
import { getHourPhtFromTime, getCurrentPhtHour } from '@/lib/operating-hours';
```

- [ ] **Step 2: Update `bookedHours` (lines 67-79)**

Replace:
```ts
  const bookedHours = useMemo(() => {
    const set = new Set<number>();
    courtBookings.forEach((b) => {
      for (
        let h = getHourPht(b.startTime);
        h < getHourPht(b.endTime);
        h++
      ) {
        set.add(h);
      }
    });
    return set;
  }, [courtBookings]);
```

With:
```ts
  const bookedHours = useMemo(() => {
    const set = new Set<number>();
    courtBookings.forEach((b) => {
      for (
        let h = getHourPhtFromTime(b.startTime);
        h < getHourPhtFromTime(b.endTime);
        h++
      ) {
        set.add(h);
      }
    });
    return set;
  }, [courtBookings]);
```

- [ ] **Step 3: Update `blockedHours` (lines 81-85)**

Replace:
```ts
  const blockedHours = useMemo(() => {
    const set = new Set<number>();
    courtBlocked.forEach((b) => set.add(getHourPht(b.time)));
    return set;
  }, [courtBlocked]);
```

With:
```ts
  const blockedHours = useMemo(() => {
    const set = new Set<number>();
    courtBlocked.forEach((b) => set.add(getHourPhtFromTime(b.time)));
    return set;
  }, [courtBlocked]);
```

- [ ] **Step 4: Update `nowPhtHour` (line 87)**

Replace:
```ts
  const nowPhtHour = getHourPht();
```

With:
```ts
  const nowPhtHour = getCurrentPhtHour();
```

- [ ] **Step 5: Run typecheck**

Run: `npx tsc --noEmit`
Expected: errors for `court-grid.tsx` and `cashier-booking-actions.ts` (Tasks 4-5); the dashboard-client file itself should be clean.

- [ ] **Step 6: Commit**

```bash
git add "app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx"
git commit -m "fix(cashier-pos): use getHourPhtFromTime for Prisma TIME values"
```

---

### Task 4: Update `court-grid.tsx` callers

**Why:** The `CourtGrid` derives the per-court status badge ("Available", "In Use", "Fully Booked") using the same buggy `getHourPht`. Without this fix, the status badge would still compute booked hours shifted by +8.

**Files:**
- Modify: `app/(protected)/cashier/pos/_components/court-grid.tsx:6,20,28-29,37,42,112-113`

**Interfaces:**
- Consumes: `getHourPhtFromTime` for each `b.startTime`/`b.endTime`/`b.time` Prisma field
- Consumes: `getCurrentPhtHour()` for the `now` calculation (line 93 calls `new Date()` directly; pass that to `getHourPhtFromTime` only if it's a Prisma-style time — it isn't, so use `getCurrentPhtHour()`)

- [ ] **Step 1: Update the import**

Replace:
```ts
import { getHourPht } from '@/lib/operating-hours';
```

With:
```ts
import { getHourPhtFromTime, getCurrentPhtHour } from '@/lib/operating-hours';
```

- [ ] **Step 2: Update `deriveStatus` (lines 20-42)**

Replace:
```ts
  const nowHour = getHourPht(now);
  const available = new Set(oh.availableHours);

  // Outside operating hours
  if (!available.has(nowHour)) return 'outside-hours';

  // In-use check: now is inside any booking range
  const isInUse = existingBookings.some((b) => {
    const s = getHourPht(b.startTime);
    const e = getHourPht(b.endTime);
    return nowHour >= s && nowHour < e;
  });
  if (isInUse) return 'in-use';

  // Count free hours
  const bookedHours = new Set<number>();
  existingBookings.forEach((b) => {
    for (let h = getHourPht(b.startTime); h < getHourPht(b.endTime); h++) {
      bookedHours.add(h);
    }
  });
  const blockedHours = new Set<number>();
  blockedSlots.forEach((b) => blockedHours.add(getHourPht(b.time)));
```

With:
```ts
  const nowHour = getCurrentPhtHour();
  const available = new Set(oh.availableHours);

  // Outside operating hours
  if (!available.has(nowHour)) return 'outside-hours';

  // In-use check: now is inside any booking range
  const isInUse = existingBookings.some((b) => {
    const s = getHourPhtFromTime(b.startTime);
    const e = getHourPhtFromTime(b.endTime);
    return nowHour >= s && nowHour < e;
  });
  if (isInUse) return 'in-use';

  // Count free hours
  const bookedHours = new Set<number>();
  existingBookings.forEach((b) => {
    for (let h = getHourPhtFromTime(b.startTime); h < getHourPhtFromTime(b.endTime); h++) {
      bookedHours.add(h);
    }
  });
  const blockedHours = new Set<number>();
  blockedSlots.forEach((b) => blockedHours.add(getHourPhtFromTime(b.time)));
```

- [ ] **Step 3: Update the `bookedCount` reducer (lines 111-115)**

Replace:
```ts
          const bookedCount = courtBookings.reduce((acc, b) => {
            const s = getHourPht(b.startTime);
            const e = getHourPht(b.endTime);
            return acc + (e - s);
          }, 0);
```

With:
```ts
          const bookedCount = courtBookings.reduce((acc, b) => {
            const s = getHourPhtFromTime(b.startTime);
            const e = getHourPhtFromTime(b.endTime);
            return acc + (e - s);
          }, 0);
```

- [ ] **Step 4: Remove the unused `now` variable (line 93)**

Replace:
```ts
  const now = new Date();

  return (
```

With:
```ts
  return (
```

(The `now` variable is no longer used after Step 2 switched to `getCurrentPhtHour()`.)

- [ ] **Step 5: Run typecheck**

Run: `npx tsc --noEmit`
Expected: errors only for `cashier-booking-actions.ts` (Task 5). `court-grid.tsx` and `cashier-dashboard-client.tsx` should be clean.

- [ ] **Step 6: Commit**

```bash
git add "app/(protected)/cashier/pos/_components/court-grid.tsx"
git commit -m "fix(cashier-pos): use getHourPhtFromTime in CourtGrid status derivation"
```

---

### Task 5: Update `cashier-booking-actions.ts` callers

**Why:** The server action computes `startH`/`endH` from `parsePhtTimeOfDay` results — those are also Prisma-style `Date` objects and must use `getHourPhtFromTime`. The CONFLICT handler at lines 256-257 already uses `getUTCHours()` directly (correct), but we should standardize on `getHourPhtFromTime` for clarity.

**Files:**
- Modify: `actions/cashier-booking-actions.ts:32-38,218-219,255-258`

**Interfaces:**
- Consumes: `getHourPhtFromTime` for `parsePhtTimeOfDay` outputs and for `overlap.startTime`/`overlap.endTime` (Prisma TIME values)

- [ ] **Step 1: Update the import**

Replace:
```ts
import {
  isWithinOperatingHours,
  getHourPht,
  getDayOfWeekPht,
  parsePhtTimeOfDay,
  getYmdPht,
} from '@/lib/operating-hours';
```

With:
```ts
import {
  isWithinOperatingHours,
  getHourPhtFromTime,
  getDayOfWeekPht,
  parsePhtTimeOfDay,
  getYmdPht,
} from '@/lib/operating-hours';
```

- [ ] **Step 2: Update operating-hours guard (lines 218-219)**

Replace:
```ts
      const startH = getHourPht(st);
      const endH = getHourPht(et);
```

With:
```ts
      const startH = getHourPhtFromTime(st);
      const endH = getHourPhtFromTime(et);
```

- [ ] **Step 3: Update conflict-hour computation (lines 255-259)**

Replace:
```ts
        const conflictingHours = overlaps.flatMap((o) => {
          const s = o.startTime.getUTCHours();
          const e = o.endTime.getUTCHours();
          return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
        });
```

With:
```ts
        const conflictingHours = overlaps.flatMap((o) => {
          const s = getHourPhtFromTime(o.startTime);
          const e = getHourPhtFromTime(o.endTime);
          return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
        });
```

- [ ] **Step 4: Run typecheck and the harness**

Run:
```bash
npx tsc --noEmit
npx tsx scripts/test-get-hour-pht.ts
```

Expected: typecheck passes with no errors; harness exits 0.

- [ ] **Step 5: Commit**

```bash
git add actions/cashier-booking-actions.ts
git commit -m "fix(cashier-booking): use getHourPhtFromTime for Prisma TIME values"
```

---

### Task 6: Run the existing cashier Playwright suite

**Why:** The existing `tests/cashier-booking.spec.ts` and `tests/cashier-bookings-list.spec.ts` exercise the booking flow end-to-end. They should still pass after the fix — the only change is which hour is reported as "booked", and the tests use the cashier UI's own booking flow (so the round-trip from client → server → DB → client uses the same convention).

**Files:**
- Read: `tests/cashier-booking.spec.ts`, `tests/cashier-bookings-list.spec.ts`

- [ ] **Step 1: Start the dev server**

Run: `npm run dev` (in another shell; run in background)
Wait for: `Ready in ...` log line.

- [ ] **Step 2: Run the cashier booking suite**

Run: `npx playwright test tests/cashier-booking.spec.ts tests/cashier-bookings-list.spec.ts`
Expected: both pass. If any fail, the failure is a regression — read the assertion and the failure screenshot; the most likely cause is an hour-slot that the test previously expected to be open is now reported as booked (i.e. the fix is *more* correct than the test was).

- [ ] **Step 3: Commit (only if changes were needed)**

```bash
git add tests/
git commit -m "test(cashier): adjust slot expectations for hour-pht fix"
```

---

### Task 7: Add a regression Playwright test

**Why:** A targeted E2E test that creates a booking at 22:00 on Court 3 and verifies the slot grid shows hour 22:00 as booked/struck-through (not hour 06:00). This locks in the fix against future regressions.

**Files:**
- Create: `tests/cashier-pos-hour-display.spec.ts`

**Interfaces:**
- Consumes: `signInAsCashier` from `tests/helpers/auth`
- Consumes: `cashier@example.com` / `Cashier123!` (seeded by `prisma db seed`)
- Uses: `data-testid="cashier-hour-slot-<uuid>-<hour>"` from `time-slot-picker.tsx:161`

- [ ] **Step 1: Create the test file**

```ts
// tests/cashier-pos-hour-display.spec.ts
import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';
import { prisma } from '@/lib/prisma';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3002';
const POS_URL = `${BASE}/cashier/pos`;

/**
 * Regression: a booking at PHT 22:00 must show as hour 22:00 booked on the
 * slot grid, not hour 06:00 (the bug fixed by splitting `getHourPht`).
 *
 * Setup: prisma db seed creates Court 3 - Championship with operating hours
 * 06:00..22:59 PHT. We pre-insert a CONFIRMED booking at 22:00..23:00 today
 * via the Prisma client, then load /cashier/pos and assert the slot grid.
 */
test('regression: PHT 22:00 booking shows as 22:00 booked, not 06:00', async ({ page }) => {
  await signInAsCashier(page);

  // Find Court 3
  const court = await prisma.court.findFirst({ where: { name: 'Court 3 - Championship' } });
  if (!court) throw new Error('Court 3 not seeded — run `npm run db:seed`');

  // Pick a unique idempotency key per run so the test is repeatable
  const idem = `regression-${Date.now()}`;
  const today = new Date().toISOString().slice(0, 10); // PHT today is handled by the server
  const date = new Date(`${today}T00:00:00.000Z`);

  // Clean any prior regression row (best-effort)
  await prisma.booking.deleteMany({ where: { idempotencyKey: { startsWith: 'regression-' } } });

  await prisma.booking.create({
    data: {
      referenceNumber: `REGR-${Date.now()}`,
      idempotencyKey: idem,
      courtId: court.id,
      date,
      startTime: new Date(`1970-01-01T22:00:00.000Z`),
      endTime: new Date(`1970-01-01T23:00:00.000Z`),
      duration: 1,
      subtotal: 0,
      convenienceFee: 0,
      total: 0,
      status: 'CONFIRMED',
      profileId: (await prisma.profile.findFirstOrThrow({ where: { group: { slug: 'walkins' } } })).id,
    },
  });

  await page.goto(POS_URL);
  await page.waitForLoadState('networkidle');

  // Click Court 3 to render its slot grid
  await page.locator(`[data-testid="cashier-court-card-${court.uuid}"]`).click();
  await page.waitForLoadState('networkidle');

  // 22:00 must be present, disabled, and struck-through (booked)
  const slot22 = page.locator(`[data-testid="cashier-hour-slot-${court.uuid}-22"]`);
  await expect(slot22).toBeVisible();
  await expect(slot22).toBeDisabled();
  await expect(slot22).toHaveClass(/line-through/);

  // 06:00 must NOT be marked as booked (the bug would mark it so)
  const slot06 = page.locator(`[data-testid="cashier-hour-slot-${court.uuid}-6"]`);
  await expect(slot06).toBeVisible();
  await expect(slot06).not.toHaveClass(/line-through/);

  // Cleanup
  await prisma.booking.deleteMany({ where: { idempotencyKey: { startsWith: 'regression-' } } });
});
```

- [ ] **Step 2: Run the test**

Run: `npx playwright test tests/cashier-pos-hour-display.spec.ts`
Expected: PASS. If it fails, the assertion failure pinpoints exactly which hour is being misread.

- [ ] **Step 3: Commit**

```bash
git add tests/cashier-pos-hour-display.spec.ts
git commit -m "test(cashier-pos): regression test for hour-pht fix"
```

---

## Self-Review

**1. Spec coverage:**

| Requirement | Covered by |
|---|---|
| `getHourPhtFromTime` reads PHT hour from Prisma `Date` without `+8` | Task 2 |
| `getCurrentPhtHour` reads wall-clock PHT (`+8`) | Task 2 |
| `cashier-dashboard-client.tsx` uses the right helper for each input | Task 3 |
| `court-grid.tsx` uses the right helper for each input | Task 4 |
| `cashier-booking-actions.ts` uses the right helper for each input | Task 5 |
| Existing cashier tests still pass | Task 6 |
| New regression test catches the bug | Task 7 |
| Smoke harness for both helpers | Task 1 |

**2. Placeholder scan:** No "TBD" / "implement later" / "similar to Task N" — every implementable step shows the exact code or command.

**3. Type consistency:** `getHourPhtFromTime(d: Date): number` and `getCurrentPhtHour(): number` defined in Task 2; consumed by Tasks 3, 4, 5, 7. Naming matches across all tasks.

---

**Plan complete and saved to `docs/superpowers/plans/2026-08-13-fix-cashier-hour-pht-utc-mismatch.md`. Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**

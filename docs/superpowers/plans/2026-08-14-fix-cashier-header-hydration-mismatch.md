# Cashier Header Hydration Mismatch Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the React hydration mismatch in the cashier header by rendering all dates, times, and currency through fixed-locale, venue-timezone formatters instead of the host's ambient locale.

**Architecture:** The bug is a locale mismatch, not a React bug. `formatToday()` calls `toLocaleDateString(undefined, …)`, so Node's ICU default (`en-US` → "Fri, Aug 14, 2026") renders on the server and the browser's OS locale (`en-GB` → "Fri, 14 Aug 2026") renders on the client. We introduce one shared formatter module pinned to `en-PH` + `Asia/Manila`, route every client-rendered date/currency through it, and mount-gate the only genuinely non-deterministic value (the ticking wall clock).

**Tech Stack:** Next.js 16.2.10 (Turbopack, App Router), React 19, TypeScript, Playwright (the repo's only test runner — no vitest/jest is installed), `Intl.DateTimeFormat` / `Intl.NumberFormat`.

**Spec:** This plan. The originating artifact is the runtime error report reproduced under "Defect Report" below — there is no separate spec document.

---

## Defect Report

```
Hydration failed because the server rendered text didn't match the client.

<span data-slot="badge" data-testid="cashier-today-date">
+   Fri, Aug 14, 2026     ← server
-   Fri, 14 Aug 2026      ← client

at Badge (components/ui/badge.tsx:36:19)
at CashierHeader (app/(protected)/cashier/pos/_components/cashier-header.tsx:36:11)
at CashierBookingLayout (app/(protected)/cashier/pos/layout.tsx:10:7)
```

### Root cause

`app/(protected)/cashier/pos/_components/cashier-header.tsx:7`

```tsx
function formatToday() {
  return new Date().toLocaleDateString(undefined, {   // ← undefined = ambient locale
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  });
}
```

Passing `undefined` as the locale tells `Intl` to use the runtime's default. That resolves differently in the two places this component renders:

| Runtime | Resolved locale | Output |
| --- | --- | --- |
| Node (SSR) | Node's ICU default, typically `en-US` | `Fri, Aug 14, 2026` |
| Browser (hydration) | The operator's OS locale | `Fri, 14 Aug 2026` |

React compares the two strings, finds them different, and discards the server tree.

### Three defects, not one

1. **Ambient locale** (the reported error) — `toLocaleDateString(undefined, …)` at line 7.
2. **Ambient timezone** — even pinned to one locale, `new Date()` formats in the *host's* timezone. A cashier terminal set to any non-PHT timezone would show the wrong business date near midnight, while the server shows the venue's date. This repo already treats Asia/Manila as authoritative (`lib/operating-hours.ts:27` `getYmdPht`, `lib/dto/booking.ts:83` `VENUE_TZ_OFFSET_MINUTES = 8 * 60`). The header must agree with the rest of the system.
3. **Non-deterministic clock** — `const time = now.toLocaleTimeString(…)` at line 23 reads the current minute. The server renders at time T; the browser hydrates at T+n. When n crosses a minute boundary the strings differ no matter how the formatting is pinned. Formatting cannot fix this one; only mount-gating can.

Fixing (1) alone stops the console error today and leaves (2) and (3) as latent failures.

### Same-class defects found while tracing

A repo-wide grep for ambient-locale formatting in client-rendered code:

| File:line | Call | Risk |
| --- | --- | --- |
| `components/shared/review-card.tsx:20` | `toLocaleDateString()` | Same bug, no locale at all |
| `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:70` | `total.toLocaleString()` | Grouping separators differ by locale (`1,234.5` vs `1.234,5`) |
| `components/shared/booking-checkout-form.tsx:71,75,80,136` | `toLocaleString()` | Same |
| `components/shared/booking-confirmation.tsx:93` | `toLocaleString()` | Same |
| `components/shared/booking-panel-client.tsx:262,332,338,343` | `toLocaleString()` | Same |
| `components/shared/court-card.tsx:69` | `toLocaleString()` | Same |
| `app/(protected)/customer/bookings/_components/booking-card.tsx:74` | `toLocaleString()` | Same |

Deliberately **excluded** — already correct, do not touch:
- `app/(protected)/cashier/pos/_components/checkout-card.tsx:71` — passes explicit `'en-US'`.
- `app/(protected)/cashier/reports/_components/report-primitives.tsx:7` — passes explicit `'en-PH'`.
- `lib/operating-hours.ts:23,27` — passes explicit `'en-US'` / `'en-CA'` with an explicit `timeZone`.
- `components/ui/calendar.tsx`, `components/ui/chart.tsx` — vendored shadcn source; leave upstream code alone.

## Global Constraints

- **Venue timezone is `Asia/Manila`.** Every user-facing date or time in cashier surfaces must be formatted in it, regardless of host timezone.
- **Locale is `en-PH`** for every formatter added by this plan. Never pass `undefined` as a locale argument.
- **Currency symbol stays `₱` written literally in JSX**, as it is today. Do not switch to `Intl` currency style — that emits `PHP 1,234.00` and would change visible copy across seven files.
- **No new dependencies.** `Intl` is built in.
- **Test runner is Playwright only.** `npx playwright test tests/<file>`. There is no unit-test runner in this repo; do not add one.
- **Dev server for tests runs on port 3002** (`playwright.config.ts` defaults `PORT` to `3002`). Tests reach it via `baseURL`.
- **Do not modify `components/ui/*`.** `Badge` renders through base-ui's `useRender`/`mergeProps`; `suppressHydrationWarning` is not a supported passthrough and must not be relied on.
- **Follow `docs/workflow/05-frontend-conventions.md`** for component conventions before editing any component.

## File Structure

| File | Responsibility |
| --- | --- |
| `lib/utils/date-format.ts` (create) | The single source of truth for user-facing date/time/currency strings. Pure, deterministic, importable from both server and client components. |
| `app/(protected)/cashier/pos/_components/cashier-header.tsx` (modify) | Consumes the formatters; mount-gates the ticking clock. |
| `components/shared/review-card.tsx` (modify) | Consumes `formatVenueDate`. |
| Seven currency call sites (modify) | Consume `formatPeso`. |
| `tests/cashier-header-hydration.spec.ts` (create) | Regression test: asserts zero hydration errors on the console and a stable date format. |

`date-format.ts` lives in `lib/utils/` alongside the existing `time-utils.ts`, `action-result.ts`, and `toast-utils.ts` — matching the established convention for shared pure helpers.

---

### Task 1: Venue-pinned formatter module

**Files:**
- Create: `lib/utils/date-format.ts`
- Test: `tests/cashier-header-hydration.spec.ts` (created in Task 2; this task has no runnable test of its own — see Step 1)

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `VENUE_TIME_ZONE: 'Asia/Manila'`
  - `VENUE_LOCALE: 'en-PH'`
  - `formatVenueDate(date: Date): string` → `"Fri, Aug 14, 2026"`
  - `formatVenueTime(date: Date): string` → `"09:41"`
  - `formatPeso(amount: number): string` → `"1,234.50"` (digits only — the `₱` sign stays in JSX)

- [ ] **Step 1: Understand why this task has no standalone test**

This repo has no unit-test runner (`package.json` scripts are `dev`, `build`, `start`, `lint`, `format`, `db:seed` only; no vitest, jest, or `@testing-library/react` in devDependencies). Per the Global Constraints, do not add one. This module is verified through the Playwright regression test in Task 2, which exercises it in a real browser against a real server — the exact boundary where the bug lives. Proceed to Step 2.

- [ ] **Step 2: Create the formatter module**

Create `lib/utils/date-format.ts`:

```ts
/**
 * User-facing date, time, and money formatting.
 *
 * Every formatter here pins BOTH locale and timezone. Passing `undefined`
 * as a locale (or omitting `timeZone`) makes output depend on the host,
 * which differs between the Node server and the operator's browser and
 * causes React hydration mismatches.
 *
 * The venue operates in Asia/Manila, so that is the timezone the cashier
 * sees — never the terminal's own.
 */

export const VENUE_TIME_ZONE = 'Asia/Manila';
export const VENUE_LOCALE = 'en-PH';

const dateFormatter = new Intl.DateTimeFormat(VENUE_LOCALE, {
  timeZone: VENUE_TIME_ZONE,
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(VENUE_LOCALE, {
  timeZone: VENUE_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const pesoFormatter = new Intl.NumberFormat(VENUE_LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "Fri, Aug 14, 2026" — venue date, identical on server and client. */
export function formatVenueDate(date: Date): string {
  return dateFormatter.format(date);
}

/** "09:41" — venue wall-clock time, 24-hour. */
export function formatVenueTime(date: Date): string {
  return timeFormatter.format(date);
}

/**
 * "1,234.50" — digits only. Callers render the ₱ sign themselves so the
 * symbol stays literal in JSX and searchable in the codebase.
 */
export function formatPeso(amount: number): string {
  return pesoFormatter.format(amount);
}
```

- [ ] **Step 3: Verify it typechecks**

Run: `npx tsc --noEmit`
Expected: no output (clean exit).

- [ ] **Step 4: Verify the formatters are actually timezone-pinned**

Run this from the project root — it forces the process into a non-PHT timezone and checks the output is unaffected:

```bash
TZ=America/New_York npx tsx -e "import('./lib/utils/date-format.ts').then(m => { const d = new Date('2026-08-14T17:30:00Z'); console.log(m.formatVenueDate(d), '|', m.formatVenueTime(d), '|', m.formatPeso(1234.5)); })"
```

Expected output: `Sat, Aug 15, 2026 | 01:30 | 1,234.50`

Two things to check in that output. The date is the **15th** and the time is
**01:30** because 17:30 UTC is past midnight in Manila — that proves the
`timeZone` option is applied. If you see `Aug 14` or `13:30`, it is not; fix
it before continuing.

Note the format is **month-first** (`Aug 15`, not `15 Aug`). `en-PH` follows
US date order. This is deliberate: it is byte-for-byte what the Node server
already renders today, so the fix changes *nothing* a Philippine operator
sees — it only stops the browser from disagreeing.

- [ ] **Step 5: Commit**

```bash
git add lib/utils/date-format.ts
git commit -m "Add venue-pinned date, time, and peso formatters

Locale and timezone are both fixed to en-PH / Asia/Manila so output is
identical on the Node server and in the operator's browser."
```

---

### Task 2: Fix the cashier header and lock it with a regression test

**Files:**
- Create: `tests/cashier-header-hydration.spec.ts`
- Modify: `app/(protected)/cashier/pos/_components/cashier-header.tsx` (whole file)

**Interfaces:**
- Consumes: `formatVenueDate`, `formatVenueTime` from `@/lib/utils/date-format` (Task 1).
- Produces: header markup keeping the existing test ids `cashier-header`, `cashier-today-date`, `cashier-now-clock`.

- [ ] **Step 1: Write the failing test**

Create `tests/cashier-header-hydration.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

/**
 * Guards the hydration fix in cashier-header.tsx.
 *
 * The browser context is deliberately set to en-GB / America/New_York:
 * a locale AND timezone that both differ from the server's. Before the
 * fix, the date badge rendered "Aug 14" on the server and "14 Aug" in
 * the browser, and React logged a hydration error.
 */
test.use({ locale: 'en-GB', timezoneId: 'America/New_York' });

test.describe('Cashier header hydration', () => {
  test('renders with no hydration mismatch', async ({ page }) => {
    const hydrationErrors: string[] = [];
    page.on('console', (msg) => {
      const text = msg.text();
      if (
        msg.type() === 'error' &&
        (text.includes('Hydration failed') ||
          text.includes("server rendered text didn't match") ||
          text.includes('did not match'))
      ) {
        hydrationErrors.push(text);
      }
    });

    await signInAsCashier(page);
    await page.goto('/cashier/pos');
    await expect(page.getByTestId('cashier-header')).toBeVisible();

    // Give React time to hydrate and report any mismatch.
    await page.waitForLoadState('networkidle');

    expect(hydrationErrors).toEqual([]);
  });

  test('shows the venue date in a fixed format regardless of browser locale', async ({
    page,
  }) => {
    await signInAsCashier(page);
    await page.goto('/cashier/pos');

    const badge = page.getByTestId('cashier-today-date');
    await expect(badge).toBeVisible();

    // en-PH short format: "Fri, Aug 14, 2026" — month before day, matching
    // what the server already renders. An en-GB browser left to its own
    // devices would produce "Fri, 14 Aug 2026" and fail this assertion.
    await expect(badge).toHaveText(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{2}, \d{4}$/);
  });

  test('shows the venue clock once mounted', async ({ page }) => {
    await signInAsCashier(page);
    await page.goto('/cashier/pos');

    const clock = page.getByTestId('cashier-now-clock');
    await expect(clock).toBeVisible();
    await expect(clock).toHaveText(/^\d{2}:\d{2}$/);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Start the dev server in one terminal:

```bash
npm run dev -- --port 3002
```

Then in another:

```bash
npx playwright test tests/cashier-header-hydration.spec.ts
```

Expected: the first test FAILS with a non-empty `hydrationErrors` array containing "Hydration failed…". The second test FAILS because the browser renders `Fri, 14 Aug 2026` only *after* React regenerates the tree — or passes inconsistently. Both failures confirm the bug reproduces.

If the first test unexpectedly passes, the browser locale override is not taking effect — confirm `test.use({ locale: 'en-GB' })` sits at module scope, not inside `describe`.

- [ ] **Step 3: Rewrite the header**

Replace the entire contents of `app/(protected)/cashier/pos/_components/cashier-header.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatVenueDate, formatVenueTime } from '@/lib/utils/date-format';

export function CashierHeader() {
  // The date is deterministic once locale and timezone are pinned, so the
  // server and client agree and it can render during SSR.
  const [today] = useState(() => formatVenueDate(new Date()));

  // The clock is NOT deterministic: the server renders at one instant and
  // the browser hydrates a moment later, which can straddle a minute
  // boundary. Render it only after mount so there is nothing to compare.
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    setTime(formatVenueTime(new Date()));
    const id = setInterval(() => setTime(formatVenueTime(new Date())), 30_000);
    return () => clearInterval(id);
  }, []);

  return (
    <header
      className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur"
      data-testid="cashier-header"
    >
      <div className="container flex h-14 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-heading text-lg font-semibold">CourtAccess</span>
          <span className="text-sm text-muted-foreground">/ Cashier</span>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <Badge variant="outline" data-testid="cashier-today-date">
            {today}
          </Badge>
          <span
            className="font-mono tabular-nums"
            data-testid="cashier-now-clock"
            // Reserves the clock's width so the header does not shift when
            // the time appears after mount.
            style={{ minWidth: '5ch' }}
          >
            {time ?? ''}
          </span>
        </div>
      </div>
    </header>
  );
}
```

Three changes, each tied to a defect from the report:
- `formatVenueDate` replaces `toLocaleDateString(undefined, …)` — fixes defect 1 and 2.
- `useState(() => …)` computes the date once per mount instead of on every render — the lazy initializer keeps `new Date()` out of the render body, which this repo's `react-hooks` lint rules flag as impure (see the same error on `check-in-button.tsx:27`).
- The clock starts as `null` and is filled in by the effect — fixes defect 3. `minWidth: '5ch'` prevents the layout shift that gating would otherwise introduce.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test tests/cashier-header-hydration.spec.ts`
Expected: 3 passed.

- [ ] **Step 5: Confirm the browser console is clean by hand**

Open `http://localhost:3002/cashier/pos`, sign in as cashier, and open DevTools → Console. Expected: no "Hydration failed" entry. The date badge reads e.g. `Fri, Aug 14, 2026` — the server's existing format, unchanged; the clock appears within a frame of load.

- [ ] **Step 6: Verify types and lint**

Run: `npx tsc --noEmit`
Expected: no output.

Run: `npm run lint 2>&1 | grep -A3 "cashier-header"`
Expected: no output (no findings for this file).

- [ ] **Step 7: Commit**

```bash
git add app/\(protected\)/cashier/pos/_components/cashier-header.tsx tests/cashier-header-hydration.spec.ts
git commit -m "Fix hydration mismatch in cashier header

toLocaleDateString(undefined, ...) resolved to en-US on the Node server
and to the operator's OS locale in the browser, so React discarded the
server tree. Format through the venue-pinned formatters instead, and
mount-gate the wall clock, whose value genuinely differs between render
and hydration.

Adds a Playwright regression test that runs the browser under en-GB /
America/New_York and asserts a clean console."```

---

### Task 3: Fix the review card date

**Files:**
- Modify: `components/shared/review-card.tsx:20`

**Interfaces:**
- Consumes: `formatVenueDate` from `@/lib/utils/date-format` (Task 1).
- Produces: nothing new.

- [ ] **Step 1: Confirm the defect is live**

Run: `grep -n "toLocaleDateString" components/shared/review-card.tsx`
Expected: `20:          {new Date(review.createdAt).toLocaleDateString()}`

This is the same bug as the header with no locale argument at all, so it is
strictly worse: `en-US` gives `8/14/2026` while `en-GB` gives `14/08/2026`.

- [ ] **Step 2: Add the import**

In `components/shared/review-card.tsx`, after the existing imports at the top
of the file:

```tsx
import { Review } from '@/lib/types';
import { StarIcon } from 'lucide-react';
import { formatVenueDate } from '@/lib/utils/date-format';
```

- [ ] **Step 3: Replace the call**

Change line 20 from:

```tsx
          {new Date(review.createdAt).toLocaleDateString()}
```

to:

```tsx
          {formatVenueDate(new Date(review.createdAt))}
```

- [ ] **Step 4: Verify no ambient-locale call remains in this file**

Run: `grep -n "toLocale" components/shared/review-card.tsx`
Expected: no output.

- [ ] **Step 5: Verify types**

Run: `npx tsc --noEmit`
Expected: no output.

- [ ] **Step 6: Commit**

```bash
git add components/shared/review-card.tsx
git commit -m "Format review dates through the venue formatter

toLocaleDateString() with no locale rendered 8/14/2026 on the server and
14/08/2026 in an en-GB browser."
```

---

### Task 4: Fix ambient-locale currency formatting

**Files:**
- Modify: `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:70`
- Modify: `components/shared/booking-checkout-form.tsx:71,75,80,136`
- Modify: `components/shared/booking-confirmation.tsx:93`
- Modify: `components/shared/booking-panel-client.tsx:262,332,338,343`
- Modify: `components/shared/court-card.tsx:69`
- Modify: `app/(protected)/customer/bookings/_components/booking-card.tsx:74`

**Interfaces:**
- Consumes: `formatPeso` from `@/lib/utils/date-format` (Task 1).
- Produces: nothing new.

- [ ] **Step 1: Understand the risk being closed**

`Number.prototype.toLocaleString()` with no locale is the same ambient-locale
trap as the date bug. `1234.5` renders as `1,234.5` under `en-US` and
`1.234,5` under `de-DE`. These are client components, so Next.js renders them
on the server too — every one is a latent hydration mismatch that only fires
for operators whose OS locale differs from the server's. None of them has
surfaced yet because the team's machines happen to match.

- [ ] **Step 2: List the exact call sites**

Run:

```bash
grep -rn "toLocaleString()" --include=*.tsx app components | grep -v "components/ui/"
```

Expected: exactly these 12 lines across the 6 files listed above.

```
app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:70
app/(protected)/customer/bookings/_components/booking-card.tsx:74
components/shared/booking-checkout-form.tsx:71
components/shared/booking-checkout-form.tsx:75
components/shared/booking-checkout-form.tsx:80
components/shared/booking-checkout-form.tsx:136
components/shared/booking-confirmation.tsx:93
components/shared/booking-panel-client.tsx:262
components/shared/booking-panel-client.tsx:332
components/shared/booking-panel-client.tsx:338
components/shared/booking-panel-client.tsx:343
components/shared/court-card.tsx:69
```

If the output does not match, re-read this task's file list against the grep
before editing — another change may have landed since this plan was written.

- [ ] **Step 3: Apply the same edit to every site**

For each file, add the import (merge with existing `@/lib/utils/...` imports
if one is already present):

```tsx
import { formatPeso } from '@/lib/utils/date-format';
```

Then replace each occurrence. The pattern is always the same — the `₱` stays
literal in the JSX, only the number formatting changes:

```tsx
// Before
₱{total.toLocaleString()}
// After
₱{formatPeso(total)}
```

```tsx
// Before
₱{subtotal.toLocaleString()}
// After
₱{formatPeso(subtotal)}
```

```tsx
// Before
₱{convenienceFee.toLocaleString()}
// After
₱{formatPeso(convenienceFee)}
```

```tsx
// Before
₱{court.pricePerHour.toLocaleString()}
// After
₱{formatPeso(court.pricePerHour)}
```

```tsx
// Before
₱{booking.total.toLocaleString()}
// After
₱{formatPeso(booking.total)}
```

`booking-checkout-form.tsx:136` is inside a template literal, so it needs
brace-free interpolation:

```tsx
// Before
{isBooking ? 'Processing...' : `Pay ₱${total.toLocaleString()}`}
// After
{isBooking ? 'Processing...' : `Pay ₱${formatPeso(total)}`}
```

- [ ] **Step 4: Verify every site was converted**

Run:

```bash
grep -rn "toLocaleString()" --include=*.tsx app components | grep -v "components/ui/"
```

Expected: no output.

- [ ] **Step 5: Note the visible copy change**

`formatPeso` always emits two decimal places, so `₱1,200` now reads
`₱1,200.00`. This is intentional — it matches the reports page, which already
formats money to two decimals via `report-primitives.ts`. Consistent money
formatting across the app is the point. Confirm the checkout and court-card
screens still look right at a glance before committing.

- [ ] **Step 6: Verify types and build**

Run: `npx tsc --noEmit`
Expected: no output.

Run: `npm run build`
Expected: build completes; `/cashier/pos`, `/cashier/bookings`, `/courts/[id]`,
and `/customer/bookings` all appear in the route list.

- [ ] **Step 7: Run the full regression suite**

Run: `npx playwright test tests/cashier-header-hydration.spec.ts tests/cashier-bookings-list.spec.ts`
Expected: all pass. The bookings-list spec asserts on booking totals, so it is
the one most likely to catch an unintended copy change from Step 5.

- [ ] **Step 8: Commit**

```bash
git add app components
git commit -m "Format currency through the venue formatter

Number.toLocaleString() with no locale is the same ambient-locale trap as
the date bug: 1,234.5 on en-US, 1.234,5 on de-DE, both rendered on server
and client. Amounts now always show two decimals, matching reports."
```

---

## Verification

After all four tasks, confirm the whole chain:

- [ ] `npx tsc --noEmit` → no output
- [ ] `npm run build` → completes
- [ ] `npx playwright test tests/cashier-header-hydration.spec.ts` → 3 passed
- [ ] `grep -rn "toLocaleDateString(undefined\|toLocaleTimeString(undefined\|toLocaleString()" --include=*.tsx app components | grep -v "components/ui/"` → no output
- [ ] Manual: load `/cashier/pos` with DevTools open, console shows no hydration error

## Out of scope

- **`components/ui/calendar.tsx`, `components/ui/chart.tsx`** — vendored shadcn source. Their `toLocaleString` calls take an explicit `locale?.code`; changing them would diverge from upstream and break the next `shadcn add`.
- **A lint rule banning ambient-locale calls.** Worth doing, but it is its own change with its own review — the ESLint flat config would need a `no-restricted-syntax` selector, and this repo already carries 23 lint errors that such a rule would compete with for attention. File separately.
- **Server-side date formatting.** Server Components render once, so they cannot mismatch. Only client components were in scope.

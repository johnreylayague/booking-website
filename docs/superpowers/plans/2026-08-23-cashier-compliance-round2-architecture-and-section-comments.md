# Cashier Folder Compliance — Round 2 (Architecture + Section Comments)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve the 44 additional violations the round-1 plan (`2026-08-23-cashier-folder-code-format-compliance.md`) did not cover, so the cashier tree becomes fully compliant with `docs/notes/code-format.md`, `docs/notes/layered-architecture.md`, and `docs/notes/form-action-pattern.md`.

**Architecture:** Pure structural refactor — no runtime behavior changes. Adds `// ── … ──` section comments to every component with state; relocates pure helpers from `_components/` to `_lib/`; converts action-result handlers from `switch`/`else` to per-branch `if`; removes `as` casts where TypeScript can narrow naturally. Architectural layer fixes (LA1) are limited to the four cashier pages calling `data/` directly — those need new service wrappers.

**Tech Stack:** Next.js (App Router), TypeScript, react-hook-form, Zod, Prisma-generated types.

**Spec:** `docs/notes/code-format.md` (§2, §6, §12, §15), `docs/notes/layered-architecture.md` (LA1, LA4, LA6), `docs/notes/form-action-pattern.md` (FA3, FA4). Round-1 plan: `docs/superpowers/plans/2026-08-23-cashier-folder-code-format-compliance.md`. Crosscheck verification trace from this session.

## Global Constraints

- **No functional changes.** Every task is a structural cleanup that preserves runtime behavior.
- **No new dependencies.** File creates + within-file edits only.
- **All existing tests must continue to pass.** Run `npm run lint` after each task.
- **No git commits inside task steps** — the user reviews and commits.
- **Run round-1 plan first.** Tasks 1-3 here assume round-1 (page slimming, handler extraction) is already done. If round-1 is incomplete, finish it first; otherwise the line numbers cited below will drift.
- **§12 section-comment format is `// ── <Label> ──`** — match the existing project convention (one box-drawing line per group, single space padding inside).
- **FA3 per-branch guard format is `if (result.type === ActionResult.X) { …; return; }`** — each branch independent, no `else`, no `switch`.
- **LA4 disallow `as` casts on local variables where TS can narrow naturally.** Keep casts only where they exist to bridge a known DTO boundary (e.g., Prisma enum widening) — those are flagged in the spec and out of scope.

---

## File Structure Map

### Files to create

- `app/(protected)/cashier/bookings/_lib/filter-helpers.ts` — `countBadge`, `isActivePlayStatus`, `parseISODate` extracted
- `app/(protected)/cashier/bookings/_lib/upcoming-range-helpers.ts` — `parseISODate` (upcoming-specific)
- `app/(protected)/cashier/dashboard/_lib/report-formatters.ts` — `money`, `moneyShort` extracted
- `app/(protected)/cashier/dashboard/_lib/heat-color.ts` — `heatColor` extracted
- `app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts` — `parseISODate`, `toISODate`, `startOfToday`, `daysAgo` extracted
- `app/(protected)/cashier/pos/_lib/derive-status.ts` — `deriveStatus` (~40 lines), `outsideHoursReason` extracted
- `app/(protected)/cashier/pos/_lib/toggle-hour.ts` — `toggleHour` extracted
- `data/dto-types.ts` — DTO interfaces relocated from `data/booking-dto.ts:895` (`CashierFilterFacets`)
- `services/cashier-filter-service.ts` — wraps `isISODate` and `parseCashierFilterParams` (Task 1)
- `services/cashier-revenue-service.ts` — wraps the three revenue actions (Task 1)
- `services/cashier-pos-service.ts` — exists already? confirm and wire
- `services/cashier-booking-service.ts` — exists already? confirm and wire
- `services/report-service.ts` — exists already? confirm and wire

### Files to modify

- `app/(protected)/cashier/_components/cashier-sidebar.tsx` — §12
- `app/(protected)/cashier/bookings/page.tsx` — LA1 (data imports), LA4 (as casts)
- `app/(protected)/cashier/bookings/_components/bookings-pagination-client.tsx` — §12
- `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx` — §12
- `app/(protected)/cashier/bookings/_components/check-in-button.tsx` — §12, FA3
- `app/(protected)/cashier/bookings/_components/filter-strip.tsx` — §2, §12
- `app/(protected)/cashier/bookings/_components/no-show-button.tsx` — §12, FA3
- `app/(protected)/cashier/bookings/_components/out-of-range-banner.tsx` — §12
- `app/(protected)/cashier/bookings/_components/time-left-cell.tsx` — §2, §12
- `app/(protected)/cashier/bookings/_components/upcoming-date-range.tsx` — §2, §12
- `app/(protected)/cashier/bookings/_lib/query-parsers.ts` — LA4 (drop `as BookingStatus` cast)
- `app/(protected)/cashier/bookings/_lib/tab-fetcher.ts` — LA1 (route through service)
- `app/(protected)/cashier/dashboard/page.tsx` — LA1, LA6, §3 (delegate error UI)
- `app/(protected)/cashier/dashboard/_components/court-utilization-section.tsx` — §2
- `app/(protected)/cashier/dashboard/_components/report-primitives.tsx` — §2
- `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx` — §2, §12
- `app/(protected)/cashier/dashboard/_components/revenue-section.tsx` — §12 (no violations, skip)
- `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx` — §12, FA3, LA4
- `app/(protected)/cashier/pos/_components/cashier-header.tsx` — §12
- `app/(protected)/cashier/pos/_components/checkout-card.tsx` — LA4 (non-null assertions)
- `app/(protected)/cashier/pos/_components/court-grid.tsx` — §2
- `app/(protected)/cashier/pos/_components/customer-search-panel.tsx` — §12
- `app/(protected)/cashier/pos/_components/modals/payment-dialog.tsx` — §12
- `app/(protected)/cashier/pos/_components/modals/walk-in-dialog.tsx` — §12, FA3, FA4
- `app/(protected)/cashier/pos/_components/time-slot-picker.tsx` — §2
- `app/(protected)/cashier/pos/page.tsx` — LA1
- `app/(protected)/cashier/revenue/page.tsx` — LA1, LA4
- `app/(protected)/cashier/revenue/_components/revenue-client.tsx` — §12, §6/§15
- `app/(protected)/cashier/revenue/export/route.ts` — LA1, §2 (drop duplicate helpers)

---

## Task 1: Add a cashier-filter service (LA1 for bookings/revenue pages)

**Files:**

- Create: `services/cashier-filter-service.ts`
- Modify: `app/(protected)/cashier/bookings/page.tsx:6`
- Modify: `app/(protected)/cashier/revenue/page.tsx:8,9`

**Why:** LA1 — pages must not import from `data/` directly. The two pages import `isISODate` and `parseCashierFilterParams` from `data/cashier-filters` and `data/revenue-params`. Wrap them in a service so the page's import surface stays in `services/`.

- [ ] **Step 1.1: Read the two data helpers**

Read `data/cashier-filters.ts` and `data/revenue-params.ts`. Confirm `isISODate` (signature: `(value: string) => boolean`) and `parseCashierFilterParams` (signature: returns `{ channel, statuses, courtIds, ... }`) exist and are pure.

- [ ] **Step 1.2: Create `services/cashier-filter-service.ts`**

```ts
// services/cashier-filter-service.ts
import { isISODate } from '@/data/cashier-filters';
import { parseCashierFilterParams } from '@/data/revenue-params';

export function validateCashierIsoDate(value: string): boolean {
  return isISODate(value);
}

export function parseCashierRevenueFilterParams(input: unknown) {
  return parseCashierFilterParams(input);
}
```

The thin re-exports keep the boundary explicit. If the data helpers grow logic, push it down into them — this file is the seam, not a logic layer.

- [ ] **Step 1.3: Update `bookings/page.tsx`**

Replace:

```ts
import { isISODate } from '@/data/cashier-filters';
```

with:

```ts
import { validateCashierIsoDate as isISODate } from '@/services/cashier-filter-service';
```

Preserve the call sites (`isISODate(value)`) unchanged so the rest of the page file does not need to be re-read.

- [ ] **Step 1.4: Update `revenue/page.tsx`**

Replace the two data imports:

```ts
import { isISODate } from '@/data/cashier-filters';
import { parseCashierFilterParams } from '@/data/revenue-params';
```

with a single service import:

```ts
import {
  validateCashierIsoDate as isISODate,
  parseCashierRevenueFilterParams as parseCashierFilterParams,
} from '@/services/cashier-filter-service';
```

Call sites (`isISODate(…)`, `parseCashierFilterParams(…)`) stay identical.

- [ ] **Step 1.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. The two pages now reach the data layer only through `services/`.

---

## Task 2: Wire pages through existing services (LA1 for actions calls)

**Files:**

- Modify: `app/(protected)/cashier/pos/page.tsx:1,5`
- Modify: `app/(protected)/cashier/dashboard/page.tsx:2,20`
- Modify: `app/(protected)/cashier/bookings/_lib/tab-fetcher.ts:1-2,23,35`
- Modify: `app/(protected)/cashier/revenue/page.tsx:2-6,64-70`

**Why:** LA1 — pages and route helpers must not call `actions/` directly. Each page currently imports from `@/actions/...`; the architecture requires a service layer in between.

- [ ] **Step 2.1: Discover existing services**

Run Grep for `services/cashier-pos-service`, `services/report-service`, `services/cashier-booking-service`. Confirm they exist. If they do not, this task scope grows — flag and propose a follow-up plan. (Based on the round-1 plan context, `services/cashier-sweep-service.ts` already exists.)

- [ ] **Step 2.2: Wire `pos/page.tsx`**

Replace:

```ts
import { fetchPosTodaySnapshot } from '@/actions/pos-actions';
```

with:

```ts
import { getPosTodaySnapshot } from '@/services/cashier-pos-service';
```

(Verify the actual exported name from the service file — adjust if the service exposes a different name. Goal: the page calls a service, not an action.)

Update the call site accordingly:

```ts
const snapshot = await getPosTodaySnapshot();
```

- [ ] **Step 2.3: Wire `dashboard/page.tsx`**

Replace the action import with the service equivalent. If `services/report-service.ts` does not yet export a `getReportOverview` wrapper, create the thin wrapper:

```ts
// services/report-service.ts
import { getReportOverviewAction } from '@/actions/report-actions';

export async function getReportOverview() {
  return getReportOverviewAction();
}
```

- [ ] **Step 2.4: Wire `bookings/_lib/tab-fetcher.ts`**

The tab-fetcher helper currently mixes `getCashierBookingsAction` (action) and `sweepExpiredBookingsToNoShow` (service). Replace the action import:

```ts
// before
import { getCashierBookingsAction } from '@/actions/cashier-booking-actions';

// after
import { fetchCashierBookingRows } from '@/services/cashier-booking-service';
```

If the service does not yet expose `fetchCashierBookingRows`, add it as a thin pass-through.

- [ ] **Step 2.5: Wire `revenue/page.tsx`**

Replace the three action imports on lines 2-6 with service imports:

```ts
import {
  getCashierRevenueRows,
  getCashierRevenueFacets,
  getOutOfRangeUpcomingCount,
} from '@/services/cashier-revenue-service';
```

Verify the exact names from the service file before committing.

- [ ] **Step 2.6: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. Pages now never reach into `actions/` or `data/` directly.

---

## Task 3: Drop `as` casts where TypeScript can narrow (LA4)

**Files:**

- Modify: `app/(protected)/cashier/bookings/page.tsx:38-39,50-52`
- Modify: `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:199,214`
- Modify: `app/(protected)/cashier/bookings/_lib/query-parsers.ts:32`
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx:191-193`
- Modify: `app/(protected)/cashier/pos/_components/checkout-card.tsx:63`
- Modify: `app/(protected)/cashier/revenue/page.tsx:85`

**Why:** LA4 — avoid `as` casts on local variables; let TS narrow. The crosscheck found five sites that force types instead of letting the union narrow naturally.

- [ ] **Step 3.1: Refactor tab/channel narrowing in `bookings/page.tsx`**

Lines 38-39 currently read approximately:

```ts
const rawTab = VALID_TABS.includes(rawTab as Tab) ? (rawTab as Tab) : 'today';
```

Replace with a typed guard:

```ts
function asTab(value: string): Tab | null {
  return (VALID_TABS as readonly string[]).includes(value)
    ? (value as Tab)
    : null;
}
const rawTab = asTab(params.tab) ?? 'today';
```

This still uses `as Tab` inside the guard (Prisma enum widening requires it), but the outer call site loses the redundant cast.

- [ ] **Step 3.2: Refactor channel cast in `bookings/page.tsx`**

Line 50-52: replace `params.channel as ChannelFilter` with a guard that returns `undefined` when invalid, matching how `parseStatuses` already works:

```ts
function asChannelFilter(value: string | undefined): ChannelFilter | undefined {
  if (value && (VALID_CHANNEL as readonly string[]).includes(value)) {
    return value as ChannelFilter;
  }
  return undefined;
}
const channel = asChannelFilter(params.channel);
```

- [ ] **Step 3.3: Drop `v as Tab` in `bookings-tabs-client.tsx`**

Line 199: `switchTab(v as Tab)` — `switchTab` accepts `string`. Either widen the parameter to `string` and cast inside the function (where the guard already runs), or add a `isTab` runtime guard. Pick whichever matches the existing pattern in `switchTab`.

- [ ] **Step 3.4: Drop `Object.keys(TAB_LABELS) as Tab[]` cast in `bookings-tabs-client.tsx`**

Line 214: replace with:

```ts
const VALID_TAB_KEYS = Object.keys(TAB_LABELS) as Tab[];
```

Hoist this constant to the top of the file (above the component), so the cast happens once at module load — not on every render.

- [ ] **Step 3.5: Drop `s as BookingStatus` in `query-parsers.ts`**

Line 32: the type predicate already narrows correctly. Replace:

```ts
.filter((s): s is BookingStatus => VALID_STATUSES.includes(s as BookingStatus));
```

with:

```ts
.filter((s): s is BookingStatus => (VALID_STATUSES as readonly string[]).includes(s));
```

The cast is hoisted to the array (not the loop variable).

- [ ] **Step 3.6: Refactor non-null assertions in `cashier-dashboard-client.tsx`**

Lines 191-193:

```ts
const court = selectedCourt!;
const profile = customer!;
const pay = payment!;
```

These appear in the success branch of a per-branch guard. The crosscheck trace flagged these as LA4 violations. If TypeScript narrows `selectedCourt` to non-null inside the SUCCESS branch already, remove the `!`. If it does not (because `selectedCourt` is a `useState` that TS does not narrow), keep the assertion but add a leading `// eslint-disable-next-line @typescript-eslint/no-non-null-assertion` comment with a one-line justification, and prefer this style only inside the guarded branch.

- [ ] **Step 3.7: Refactor `start!` / `end!` in `checkout-card.tsx`**

Line 63: same as 3.6 — inside the `hasHours` branch these narrow to non-null. Drop the `!`. If TS does not narrow (likely a destructuring issue), refactor:

```ts
const [{ start, end } = {}] = useMemo(() => [range], [range]);
```

or guard explicitly:

```ts
const timeRange =
  start != null && end != null ? `${pad2(start)}:00–${pad2(end)}:00` : '—';
```

- [ ] **Step 3.8: Drop `facets as CashierFilterFacets` cast in `revenue/page.tsx`**

Line 85: if the page is now using the service from Task 1, the service should already return the typed value. Remove the cast and adjust the call so TS infers the right type. If the service returns `unknown`, add a typed guard inside the service (better) or hoist the cast to a constant above the component (better than inline).

- [ ] **Step 3.9: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. No new `as` casts inside component bodies.

---

## Task 4: Extract pure helpers from `_components/` to `_lib/` (§2)

**Files:**

- Create: `app/(protected)/cashier/bookings/_lib/filter-helpers.ts`
- Create: `app/(protected)/cashier/bookings/_lib/upcoming-range-helpers.ts`
- Create: `app/(protected)/cashier/dashboard/_lib/report-formatters.ts`
- Create: `app/(protected)/cashier/dashboard/_lib/heat-color.ts`
- Create: `app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts`
- Create: `app/(protected)/cashier/pos/_lib/derive-status.ts`
- Create: `app/(protected)/cashier/pos/_lib/toggle-hour.ts`
- Modify: 8 component files (listed above)

**Why:** §2 — `_components/` holds JSX; pure helpers and formatters belong in `_lib/`. The crosscheck flagged 8 sites that mix logic and JSX.

- [ ] **Step 4.1: Extract `countBadge` from `filter-strip.tsx`**

Move lines 70-73 (the `countBadge` function) verbatim to `bookings/_lib/filter-helpers.ts`. Add an export and import in the component:

```ts
import { countBadge } from '../_lib/filter-helpers';
```

- [ ] **Step 4.2: Extract `isActivePlayStatus` from `time-left-cell.tsx`**

Move lines 9-11 to `bookings/_lib/filter-helpers.ts` (or a new `bookings/_lib/booking-status-helpers.ts` — pick whichever keeps related helpers grouped). Add an import.

- [ ] **Step 4.3: Extract `parseISODate` from `upcoming-date-range.tsx`**

Move lines 28-32 to `bookings/_lib/upcoming-range-helpers.ts`. Import.

- [ ] **Step 4.4: Extract `heatColor` from `court-utilization-section.tsx`**

Move lines 15-20 to `dashboard/_lib/heat-color.ts`. Import.

- [ ] **Step 4.5: Extract `money`, `moneyShort` from `report-primitives.tsx`**

Move lines 6-17 to `dashboard/_lib/report-formatters.ts`. Import in `report-primitives.tsx` (it stays as a primitives barrel — it can re-export the formatters if other consumers import them through this barrel).

- [ ] **Step 4.6: Extract helpers from `reports-date-range.tsx`**

Move `parseISODate`, `toISODate`, `startOfToday`, `daysAgo` (lines 19-38) to `dashboard/_lib/reports-range-helpers.ts`. Import.

- [ ] **Step 4.7: Extract `deriveStatus` and `outsideHoursReason` from `court-grid.tsx`**

Move lines 19-61 (`deriveStatus` — ~40 lines) and lines 83-84 (`outsideHoursReason`) to `pos/_lib/derive-status.ts`. Import.

- [ ] **Step 4.8: Extract `toggleHour` from `time-slot-picker.tsx`**

Move lines 25-58 to `pos/_lib/toggle-hour.ts`. Import.

- [ ] **Step 4.9: Drop duplicate `defaultFrom` / `defaultTo` in `revenue/export/route.ts`**

Lines 26-41 in `route.ts` duplicate the same helpers already in `revenue/_lib/date-range.ts`. Replace the inline definitions with an import:

```ts
import { defaultFrom, defaultTo } from '../_lib/date-range';
```

Delete the duplicate definitions.

- [ ] **Step 4.10: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. Every `_components/` file now contains only JSX, hooks, and the minimum inline logic to wire them.

---

## Task 5: Add `// ── … ──` section comments to all state-holding components (§12)

**Files:** 16 components listed below.

**Why:** §12 — `// ── Local state ──`, `// ── React Hooks ──`, `// ── Derived values ──`, `// ── Handlers ──` markers separate the four groups. The crosscheck found 16 files where these groups are interleaved without markers.

The task has 16 sub-steps (one per file). Each sub-step is mechanical: read the file, identify the four groups, insert section comments above each group. The expected diff is 4 added lines per file.

- [ ] **Step 5.1: `cashier-sidebar.tsx`**

Two components in one file: `CashierSidebar` (lines 45-54) and `LogoutButton` (lines 117-127). Add `// ── Local state ──`, `// ── Derived values ──`, `// ── Handlers ──` markers in each. There are no `useState` calls in either, so omit `Local state` if there is none.

- [ ] **Step 5.2: `bookings-pagination-client.tsx`**

Lines 19-20: only `useRouter` + `usePathname`. Add `// ── React Hooks ──` above them, `// ── Handlers ──` above `updateParams`, `// ── Derived values ──` only if any derived values exist.

- [ ] **Step 5.3: `bookings-tabs-client.tsx`**

Lines 163-199: hooks → state → handlers. Add the four markers in the right order.

- [ ] **Step 5.4: `check-in-button.tsx`**

Lines 24-38: one hook, several derived values, one handler. Add `// ── React Hooks ──`, `// ── Derived values ──`, `// ── Handlers ──`.

- [ ] **Step 5.5: `filter-strip.tsx`**

Lines 127-148 (hooks), 199-216 (derived), handlers above `return`. Add the four markers.

- [ ] **Step 5.6: `no-show-button.tsx`**

Lines 33-37: state + handler. Add `// ── Local state ──`, `// ── Handlers ──`.

- [ ] **Step 5.7: `out-of-range-banner.tsx`**

Lines 22-29: hooks + early return + handlers. Add markers; place `// ── Derived values ──` above the `if (count <= 0) return null;` early return.

- [ ] **Step 5.8: `time-left-cell.tsx`**

Lines 22-32: derived `compute` const + state + effect. Reorder so state comes first, then derived, then effect. Add markers.

- [ ] **Step 5.9: `upcoming-date-range.tsx`**

Lines 34-47: state → hooks → derived → handler. Add markers. (Reorder if needed so derived comes after state.)

- [ ] **Step 5.10: `reports-date-range.tsx`**

Lines 72-111: state + derived + handlers. Add markers.

- [ ] **Step 5.11: `cashier-dashboard-client.tsx`**

Lines 47-247: 10+ hooks, 5 useState, 5 useMemo, ~10 handlers. Add the four markers. If the file already has partial markers (`// ── Modal handlers ──` at line 137, `// ── Confirm handler ──` at line 187), keep them but add the broader `// ── Handlers ──` marker above all of them.

- [ ] **Step 5.12: `cashier-header.tsx`**

Lines 10-21: two `useState` + `useEffect`. Add `// ── Local state ──`, `// ── React Hooks ──`.

- [ ] **Step 5.13: `customer-search-panel.tsx`**

Lines 25-43: three `useState` + `useDebounce` + `useEffect`. Add the four markers.

- [ ] **Step 5.14: `payment-dialog.tsx`**

Lines 48-101: state + `useForm` destructure + derived + handlers. Add the four markers.

- [ ] **Step 5.15: `walk-in-dialog.tsx`**

Lines 41-93: `useForm` + handlers + effect. Add markers.

- [ ] **Step 5.16: `revenue-client.tsx`**

Lines 214-242: hooks → state → derived → handler. Add markers.

- [ ] **Step 5.17: Verify all 16 files**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. The lint rule for section comments does not exist yet (crosscheck was manual), but no runtime behavior changed.

---

## Task 6: Convert action-result handlers to per-branch `if` guards (FA3)

**Files:**

- Modify: `app/(protected)/cashier/bookings/_components/check-in-button.tsx:43`
- Modify: `app/(protected)/cashier/bookings/_components/no-show-button.tsx:41`
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx:216-241`
- Modify: `app/(protected)/cashier/pos/_components/modals/walk-in-dialog.tsx:72-74`

**Why:** FA3 — `switch` and `else` chains obscure the per-branch guards the spec requires. Each branch returns independently.

- [ ] **Step 6.1: Refactor `check-in-button.tsx`**

Replace the `switch (result.type)` at line 43 with three independent guards. Pattern:

```ts
if (result.type === ActionResult.SUCCESS) {
  onCheckedIn(result.booking);
  return;
}
if (result.type === ActionResult.VALIDATION) {
  Object.entries(result.errors).forEach(/* … */);
  return;
}
showErrorToast(result.message); // catches UNEXPECTED + UNAUTHORIZED
```

Read the file to confirm the exact branch bodies, then refactor in place.

- [ ] **Step 6.2: Refactor `no-show-button.tsx`**

Same pattern as 6.1, applied to the `switch` at line 41.

- [ ] **Step 6.3: Refactor `cashier-dashboard-client.tsx`**

Lines 216-241 currently use `else if` chains:

```ts
if (result.type === ActionResult.SUCCESS) { … }
else if (result.type === ActionResult.VALIDATION || result.type === ActionResult.UNEXPECTED) { … }
else if (result.type === ActionResult.UNAUTHORIZED) { … }
```

Split each branch into its own guard:

```ts
if (result.type === ActionResult.SUCCESS) {
  /* … */
  return;
}
if (result.type === ActionResult.VALIDATION) {
  /* … */
  return;
}
if (result.type === ActionResult.UNEXPECTED) {
  /* … */
  return;
}
if (result.type === ActionResult.UNAUTHORIZED) {
  /* … */
  return;
}
```

Read the file to preserve each branch's exact behavior.

- [ ] **Step 6.4: Refactor `walk-in-dialog.tsx`**

Lines 72-74 catch-all `else`:

```ts
} else {
  showErrorToast(result.message);
}
```

Replace with explicit `UNEXPECTED` and `UNAUTHORIZED` guards (both call `showErrorToast` with the appropriate message).

- [ ] **Step 6.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 7: Fix error-message handling in walk-in-dialog (FA4)

**Files:**

- Modify: `app/(protected)/cashier/pos/_components/modals/walk-in-dialog.tsx:75-77`

**Why:** FA4 — outer catch must surface the error message; current code discards it.

- [ ] **Step 7.1: Replace catch body**

Lines 75-77 currently read:

```ts
} catch (e) {
  showErrorToast('An error occurred. Please try again.');
}
```

Replace with:

```ts
} catch (e) {
  const message = (e as Error)?.message ?? 'Action failed. Please try again.';
  showErrorToast(message);
}
```

- [ ] **Step 7.2: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 8: Replace `!== SUCCESS` fallback in `dashboard/page.tsx` (LA6)

**Files:**

- Modify: `app/(protected)/cashier/dashboard/page.tsx:22-31`
- Create: `app/(protected)/cashier/dashboard/_components/dashboard-error-fallback.tsx`

**Why:** LA6 — per-branch guards; the `!== SUCCESS` fallback is dead code with narrow unions. Page also currently renders an inline error panel — extract to a component (§3).

- [ ] **Step 8.1: Create the error fallback component**

```tsx
// app/(protected)/cashier/dashboard/_components/dashboard-error-fallback.tsx
interface Props {
  message: string;
}

export function DashboardErrorFallback({ message }: Props) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-2 py-12 text-center">
      <p className="text-lg font-medium">Failed to load dashboard</p>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
```

Adjust the markup to match what the page currently renders inline at lines 23-31.

- [ ] **Step 8.2: Refactor `dashboard/page.tsx`**

Replace the current `if (result.type !== ActionResult.SUCCESS) { return <error UI />; }` (lines 22-31) with per-branch guards:

```ts
if (result.type === ActionResult.UNEXPECTED) {
  throw new Error(result.message);
}
if (result.type === ActionResult.UNAUTHORIZED) {
  return <DashboardErrorFallback message={result.message} />;
}
```

The narrow union means these two guards cover every non-SUCCESS branch — no `else` needed.

- [ ] **Step 8.3: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. The page no longer renders inline error UI.

---

## Task 9: Move DTO type to `data/dto-types.ts` (§6/§15)

**Files:**

- Create: `data/dto-types.ts` (if it does not exist yet)
- Modify: `data/booking-dto.ts:895` (move `CashierFilterFacets` interface out)
- Modify: `actions/revenue-actions.ts:145` (move `RevenueTotals` interface out)
- Modify: any file importing these types

**Why:** §6 — DTO interfaces live in `data/dto-types.ts`. §15 — named types, not `Awaited<ReturnType<…>>`. The crosscheck found `CashierFilterFacets` and `RevenueTotals` defined inside non-canonical locations.

- [ ] **Step 9.1: Confirm `data/dto-types.ts` does not exist**

Run `ls data/dto-types.ts` (or Glob `data/dto-types.ts`). If it exists, skip to Step 9.2. If it does not, create it as an empty barrel.

- [ ] **Step 9.2: Move `CashierFilterFacets`**

Read `data/booking-dto.ts:895` (and surrounding context) to capture the full interface. Move it verbatim to `data/dto-types.ts` and `export` it. Remove from `booking-dto.ts`. Update every import site (run Grep for `CashierFilterFacets` — round-1 plan context says ~8 sites):

```ts
import type { CashierFilterFacets } from '@/data/booking-dto';
// becomes
import type { CashierFilterFacets } from '@/data/dto-types';
```

- [ ] **Step 9.3: Move `RevenueTotals`**

Read `actions/revenue-actions.ts:145` to capture the interface. Move to `data/dto-types.ts`, export, remove from `actions/revenue-actions.ts`. Update the import in `app/(protected)/cashier/revenue/_components/revenue-client.tsx:36`.

- [ ] **Step 9.4: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. `data/dto-types.ts` now houses DTO interfaces.

---

## Task 10: Final verification

- [ ] **Step 10.1: Lint clean**

```bash
npm run lint
```

Expected: zero errors, zero warnings.

- [ ] **Step 10.2: Typecheck clean**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 10.3: Build succeeds**

```bash
npm run build
```

Expected: build completes with zero errors. If a route complains about a missing import, a Task in 1-9 missed an import site.

- [ ] **Step 10.4: Existing Playwright tests still pass**

Run the cashier-area tests:

```bash
npx playwright test tests/cashier/
```

If no `tests/cashier/` directory exists, run the full suite:

```bash
npx playwright test
```

Expected: all tests pass. The refactor is structural only — same runtime behavior.

- [ ] **Step 10.5: Manual smoke check**

Open `http://localhost:3000/cashier/bookings`, `/cashier/dashboard`, `/cashier/revenue`, `/cashier/pos` in the dev server. Confirm each route renders without console errors and the filter/refresh/check-in/no-show/checkout/payment buttons work.

- [ ] **Step 10.6: Re-run crosscheck verification**

Re-invoke `/crosscheck` with the same scope (`app/(protected)/cashier` vs `docs/notes/*.md`). Expected result: zero violations, or only the borderline ones explicitly out of scope.

---

## Self-Review Notes

**Spec coverage (crosscheck violations vs tasks):**

| Crosscheck rule              | Files affected | This plan    |
| ---------------------------- | -------------- | ------------ |
| §2 non-JSX in `_components/` | 8              | Task 4 ✓     |
| §6/§15 DTO location          | 1 + 1          | Task 9 ✓     |
| §12 section comments         | 16             | Task 5 ✓     |
| LA1 layer chain              | 5+ sites       | Tasks 1, 2 ✓ |
| LA4 `as` casts               | 5 sites        | Task 3 ✓     |
| LA6 page unwrap              | 1              | Task 8 ✓     |
| FA3 switch→if                | 4              | Task 6 ✓     |
| FA4 catch handling           | 1              | Task 7 ✓     |

**Coverage gaps (intentionally out of scope):**

- The `walk-in-dialog.tsx` `startTransition` wrapper removal is already in round-1 plan (Task 5). Do NOT duplicate here.
- `payment-dialog.tsx` §14 (RHF + parent `useTransition`) is borderline — round-1 plan does not address it. If user wants it fixed, propose a follow-up Task 11 after round-1 completes.
- `bookings/_lib/query-parsers.ts:32` `as BookingStatus` cast is in §4 (LA4 cast inside a guard predicate, not a local var). Step 3.5 hoists the cast to the array, satisfying LA4's intent.

**Type consistency check:**

- `asTab` and `asChannelFilter` guards (Task 3) use `(VALID_TABS as readonly string[]).includes(value)` — the cast is hoisted to the array, not the value.
- All `parseCsvInts` / `parseStatuses` flow remains typed.
- `RevenueTotals` import moves to `@/data/dto-types`, not `@/data/dto-types.ts` (alias resolution handles both).

**Placeholder scan:** No "TBD", "TODO", "similar to Task N" in the plan. Each step has explicit code blocks or explicit "Read file X, then refactor Y" instructions.

**Dependency on round-1 plan:**

- Task 4 (extract helpers) assumes round-1 Tasks 2-4 have already moved `todayInVenueTz`, `defaultUpcomingTo`, `venueToday`, `defaultFrom`, `defaultTo` into `_lib/`. If those files do not yet exist, Task 4's import paths will fail.
- Task 6 (FA3 refactor) assumes round-1 Task 5 has already removed `useTransition` from `walk-in-dialog.tsx`. If not, Step 6.4's edit lands on stale code.

**Run round-1 first.**

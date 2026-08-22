# Cashier Folder Code-Format Compliance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring `app/(protected)/cashier/**` into compliance with the 18 violations identified by the crosscheck verification on 2026-08-23.

**Architecture:** Pure structural refactor — no functional behavior changes. Move misplaced files, extract page-file helpers into per-route `_lib/` directories, fix inline handlers, fix one RHF + useTransition anti-pattern, and relocate the schema to its canonical path. All existing Playwright tests must continue to pass.

**Tech Stack:** Next.js (App Router), TypeScript, Zod, react-hook-form, Prisma-generated types.

**Spec:** `docs/notes/code-format.md` (rules §1, §3, §4, §11, §14), `docs/notes/form-action-pattern.md` (§1, §3, §8), `docs/notes/layered-architecture.md`. Crosscheck verification trace from this session.

## Global Constraints

- **No functional changes.** Every task is a structural cleanup that preserves runtime behavior.
- **No new dependencies.** Only file moves, file creates, and within-file edits.
- **All existing tests must continue to pass.** Run `npm run lint` after each task.
- **No git commits inside task steps** unless explicitly listed in the step. The user reviews and commits.
- **Per-route `_lib/` folders.** Each affected route gets its own `_lib/` (not a shared one).
- **Do not unify implementations** of duplicate helpers (e.g., `venueToday` exists in both `dashboard/page.tsx` and `revenue/page.tsx` with slightly different shapes). Extract each verbatim. Unification is out of scope.
- **B1 (result unions in schema file)** is BORDERLINE-COMPLIANT — do NOT move result unions out of `cashier-booking-schema.ts`. Project-wide pattern (11/11 schema files) keeps them inline.

---

## File Structure Map

### Files to create

- `lib/schemas/cashier-booking-schema.ts` — relocated from `app/(protected)/cashier/pos/_schema/`
- `app/(protected)/cashier/bookings/_lib/date-range.ts` — `todayInVenueTz`, `addDaysVenue`, `defaultUpcomingTo`
- `app/(protected)/cashier/bookings/_lib/query-parsers.ts` — `parseCsvInts`, `parseStatuses`
- `app/(protected)/cashier/bookings/_lib/tab-fetcher.ts` — `fetchTabRows` + `TabArgs` interface
- `app/(protected)/cashier/dashboard/_lib/date-range.ts` — `venueToday`, `defaultFrom`, `defaultTo`
- `app/(protected)/cashier/revenue/_lib/date-range.ts` — `venueToday`, `defaultFrom`, `defaultTo`
- `app/(protected)/cashier/pos/_components/modals/_lib/payment-method-change.ts` — `handleMethodChange` extracted helper (if needed; see Task 5)

### Files to modify

- `app/(protected)/cashier/bookings/page.tsx`
- `app/(protected)/cashier/dashboard/page.tsx`
- `app/(protected)/cashier/revenue/page.tsx`
- `app/(protected)/cashier/revenue/_components/revenue-client.tsx`
- `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`
- `app/(protected)/cashier/bookings/_components/bookings-pagination.tsx`
- `app/(protected)/cashier/bookings/_components/filter-strip.tsx`
- `app/(protected)/cashier/bookings/_components/upcoming-date-range.tsx`
- `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx`
- `app/(protected)/cashier/pos/_components/modals/walk-in-dialog.tsx`
- `app/(protected)/cashier/pos/_components/modals/payment-dialog.tsx`
- `app/(protected)/cashier/pos/_components/court-grid.tsx`
- `app/(protected)/cashier/pos/_components/customer-search-panel.tsx`
- `app/(protected)/cashier/pos/_components/time-slot-picker.tsx`
- `actions/cashier-booking-actions.ts` — schema import path

### Files to delete

- `app/(protected)/cashier/pos/_schema/cashier-booking-schema.ts`
- `app/(protected)/cashier/pos/_schema/` (empty directory)

### New lib/schemas/ additions

- `lib/schemas/cashier-booking-schema.ts` (relocated)

---

## Task 1: Relocate schema to canonical `lib/schemas/` path (V17)

**Files:**

- Move: `app/(protected)/cashier/pos/_schema/cashier-booking-schema.ts` → `lib/schemas/cashier-booking-schema.ts`
- Modify: `actions/cashier-booking-actions.ts:30` (import path)
- Modify: `app/(protected)/cashier/pos/_components/cashier-dashboard-client.tsx:15` (import path)
- Modify: `app/(protected)/cashier/pos/_components/modals/payment-dialog.tsx:15` (import path)
- Modify: `app/(protected)/cashier/pos/_components/modals/walk-in-dialog.tsx:16` (import path)

**Why:** form-action-pattern §1 requires schemas at `lib/schemas/<feature>-schema.ts`. The current `_schema/` location inside the route folder forces four deep-path imports across the codebase.

- [ ] **Step 1.1: Read current schema file**

Read `app/(protected)/cashier/pos/_schema/cashier-booking-schema.ts` (77 lines, contents already known from crosscheck). Confirm it contains all four Zod schemas and both result-union types verbatim.

- [ ] **Step 1.2: Create `lib/schemas/cashier-booking-schema.ts`**

Write the exact same content to `D:\Github\booking-website\.claude\worktrees\refactor-customer\lib\schemas\cashier-booking-schema.ts`. Do not modify the file's contents — only the location.

- [ ] **Step 1.3: Update 4 import sites**

Replace every import path of the form:

```ts
} from '@/app/(protected)/cashier/pos/_schema/cashier-booking-schema';
```

with:

```ts
} from '@/lib/schemas/cashier-booking-schema';
```

Files and exact line numbers to edit:

- `D:\Github\booking-website\.claude\worktrees\refactor-customer\actions\cashier-booking-actions.ts:30`
- `D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\cashier\pos\_components\cashier-dashboard-client.tsx:15`
- `D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\cashier\pos\_components\modals\payment-dialog.tsx:15`
- `D:\Github\booking-website\.claude\worktrees\refactor-customer\app\(protected)\cashier\pos\_components\modals\walk-in-dialog.tsx:16`

Use Edit tool with `replace_all: false` for each file (each file has exactly one occurrence of this import path).

- [ ] **Step 1.4: Delete the old schema file and empty directory**

```bash
rm "app/(protected)/cashier/pos/_schema/cashier-booking-schema.ts"
rmdir "app/(protected)/cashier/pos/_schema"
```

If the directory still has files (it shouldn't — Glob confirmed it had only one), stop and report.

- [ ] **Step 1.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. If a missing-import error appears, the path replacement missed a site — run Grep for `@/app/(protected)/cashier/pos/_schema` to find any remaining reference.

---

## Task 2: Extract helpers from `bookings/page.tsx` (V4)

**Files:**

- Create: `app/(protected)/cashier/bookings/_lib/date-range.ts`
- Create: `app/(protected)/cashier/bookings/_lib/query-parsers.ts`
- Create: `app/(protected)/cashier/bookings/_lib/tab-fetcher.ts`
- Modify: `app/(protected)/cashier/bookings/page.tsx`

**Why:** code-format §3 — `page.tsx` should contain only `export default async function Page() {}`. Currently 90+ lines of helpers live inside the page file.

- [ ] **Step 2.1: Create `bookings/_lib/date-range.ts`**

Move lines 25-40 of `bookings/page.tsx` (todayInVenueTz, addDaysVenue, defaultUpcomingTo, plus the `DEFAULT_UPCOMING_DAYS` constant on line 23) into a new file. Adjust imports — `addDays` from `date-fns` and `TIME_ZONE_OFFSET_MINUTES` from `@/constants/timezone` move from the page to this file.

```ts
// app/(protected)/cashier/bookings/_lib/date-range.ts
import { addDays } from 'date-fns';
import { TIME_ZONE_OFFSET_MINUTES } from '@/constants/timezone';

export const DEFAULT_UPCOMING_DAYS = 30;

export function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + TIME_ZONE_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

export function addDaysVenue(fromYmd: string, days: number): string {
  const [y, m, d] = fromYmd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return addDays(dt, days).toISOString().split('T')[0];
}

export function defaultUpcomingTo(): string {
  return addDaysVenue(todayInVenueTz(), DEFAULT_UPCOMING_DAYS);
}
```

- [ ] **Step 2.2: Create `bookings/_lib/query-parsers.ts`**

Move `parseCsvInts` and `parseStatuses` (lines 57-73 of bookings/page.tsx) and the `VALID_TABS`, `VALID_CHANNEL`, `VALID_STATUSES` constants (lines 42-55) into this file. Note: `Tab` and `ChannelFilter` types currently live at the page level — relocate them too since they are exported-by-reference for the parsers' return types.

```ts
// app/(protected)/cashier/bookings/_lib/query-parsers.ts
import { BookingStatus } from '@/prisma/generated/prisma/enums';

export type Tab = 'upcoming' | 'today';
export const VALID_TABS: Tab[] = ['upcoming', 'today'];

export type ChannelFilter = 'online' | 'walkin';
export const VALID_CHANNEL: ChannelFilter[] = ['online', 'walkin'];

export const VALID_STATUSES: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.NO_SHOW,
  BookingStatus.CANCELLED,
  BookingStatus.REFUNDED,
  BookingStatus.COMPLETED,
];

export function parseCsvInts(input: string | undefined): number[] {
  if (!input) return [];
  return input
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

export function parseStatuses(input: string | undefined): BookingStatus[] {
  if (!input) return [];
  return input
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s): s is BookingStatus =>
      VALID_STATUSES.includes(s as BookingStatus)
    );
}
```

- [ ] **Step 2.3: Create `bookings/_lib/tab-fetcher.ts`**

Move the `TabArgs` interface and `fetchTabRows` function (lines 75-116 of bookings/page.tsx).

```ts
// app/(protected)/cashier/bookings/_lib/tab-fetcher.ts
import { getCashierBookingsAction } from '@/actions/cashier-booking-actions';
import { sweepExpiredBookingsToNoShow } from '@/services/cashier-sweep-service';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { Tab, ChannelFilter } from './query-parsers';
import { todayInVenueTz } from './date-range';

export interface TabArgs {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: 'upcoming' | 'all';
}

export async function fetchTabRows(
  tab: Tab,
  facets: {
    channel?: ChannelFilter;
    statuses?: BookingStatus[];
    courtIds?: number[];
  },
  range: { dateFrom: string; dateTo: string }
) {
  await sweepExpiredBookingsToNoShow();

  const args: TabArgs =
    tab === 'upcoming'
      ? {
          date: range.dateFrom,
          dateFrom: range.dateFrom,
          dateTo: range.dateTo,
          status: 'upcoming',
        }
      : { date: todayInVenueTz(), status: 'all' };

  const { items } = await getCashierBookingsAction({
    ...args,
    channel: facets.channel,
    statuses: facets.statuses,
    courtIds: facets.courtIds,
    page: 1,
    pageSize: 200,
  });
  return items;
}
```

- [ ] **Step 2.4: Update `bookings/page.tsx` to use the new `_lib/` files**

Edit `app/(protected)/cashier/bookings/page.tsx` to:

1. Remove the `DEFAULT_UPCOMING_DAYS` constant and the `todayInVenueTz`, `addDaysVenue`, `defaultUpcomingTo`, `parseCsvInts`, `parseStatuses`, `VALID_TABS`, `VALID_CHANNEL`, `VALID_STATUSES`, `Tab` type, `ChannelFilter` type, `TabArgs` interface, and `fetchTabRows` function definitions.
2. Remove the now-unused imports (`addDays` from `date-fns`, `BookingStatus` from `@/prisma/generated/prisma/enums`).
3. Add imports from the new `_lib/` files:
   ```ts
   import { defaultUpcomingTo, todayInVenueTz } from './_lib/date-range';
   import {
     type Tab,
     VALID_TABS,
     type ChannelFilter,
     VALID_CHANNEL,
     parseCsvInts,
     parseStatuses,
   } from './_lib/query-parsers';
   import { fetchTabRows } from './_lib/tab-fetcher';
   ```
4. Keep `isISODate` import from `@/data/cashier-filters` (still used inline on lines 157-158).
5. Keep `TIME_ZONE_OFFSET_MINUTES` import ONLY IF `todayInVenueTz` is still used in `page.tsx` directly (it is — line 156 uses `todayInVenueTz()`). Do NOT remove `TIME_ZONE_OFFSET_MINUTES` if the page still uses it directly.

The page file should end at roughly the same number of lines as before the imports, minus ~90 lines of helpers.

- [ ] **Step 2.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. If `tRPC` complains about missing imports, the page still references a helper that's now in `_lib/` — Grep the page for the function name and add a missing import.

---

## Task 3: Refactor `dashboard/page.tsx` (V3, V18)

**Files:**

- Create: `app/(protected)/cashier/dashboard/_lib/date-range.ts`
- Modify: `app/(protected)/cashier/dashboard/page.tsx`

**Why:** §3 (helpers in page file) + §8/§18 (string-literal discriminator `'success'` instead of `ActionResult.SUCCESS`).

- [ ] **Step 3.1: Create `dashboard/_lib/date-range.ts`**

Move lines 8-21 of `dashboard/page.tsx` (venueToday, defaultFrom, defaultTo) verbatim.

```ts
// app/(protected)/cashier/dashboard/_lib/date-range.ts
import { TIME_ZONE_OFFSET_MINUTES } from '@/constants/timezone';

export function venueToday(): Date {
  return new Date(Date.now() + TIME_ZONE_OFFSET_MINUTES * 60 * 1000);
}

export function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().split('T')[0];
}

export function defaultTo(): string {
  return venueToday().toISOString().split('T')[0];
}
```

- [ ] **Step 3.2: Replace the string-literal discriminator in `dashboard/page.tsx`**

Line 38 currently reads:

```ts
if (result.type !== 'success') {
```

Replace with:

```ts
if (result.type !== ActionResult.SUCCESS) {
```

Add an import at the top of the file (with the other `@/` imports):

```ts
import { ActionResult } from '@/utils/action-result';
```

- [ ] **Step 3.3: Remove the three helpers from `dashboard/page.tsx`**

Delete the `venueToday`, `defaultFrom`, `defaultTo` function definitions (lines 8-21) from the page file. Delete the `TIME_ZONE_OFFSET_MINUTES` import (line 3) — no longer used in the page.

- [ ] **Step 3.4: Add `_lib/` import to `dashboard/page.tsx`**

```ts
import { defaultFrom, defaultTo } from './_lib/date-range';
```

- [ ] **Step 3.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 4: Refactor `revenue/page.tsx` (V5, V6)

**Files:**

- Create: `app/(protected)/cashier/revenue/_lib/date-range.ts`
- Modify: `app/(protected)/cashier/revenue/page.tsx`

**Why:** §3 (helpers in page) + §4 (dynamic `await import(...)` should be static).

- [ ] **Step 4.1: Create `revenue/_lib/date-range.ts`**

Move lines 15-43 of `revenue/page.tsx` (venueToday, defaultFrom, defaultTo) verbatim, including the inline PHT offset comment. The revenue version hardcodes `(8 * 60 + 0) * 60 * 1000` instead of using `TIME_ZONE_OFFSET_MINUTES` — keep this difference. (Unification is out of scope.)

```ts
// app/(protected)/cashier/revenue/_lib/date-range.ts

export function venueToday(): Date {
  const shifted = new Date(Date.now() + (8 * 60 + 0) * 60 * 1000);
  const ymd = shifted.toISOString().split('T')[0];
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function defaultTo(): string {
  const d = venueToday();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
```

- [ ] **Step 4.2: Replace dynamic import in `revenue/page.tsx`**

Line 79:

```ts
const { parseCashierFilterParams } = await import('@/data/revenue-params');
```

Move to a static top-of-file import. Add with the other `@/` imports:

```ts
import { parseCashierFilterParams } from '@/data/revenue-params';
```

Then delete line 79 (the dynamic import line). Update line 80 to remove the `const { ... } = ` destructure, since the function is now imported directly:

```ts
// Before (line 79-80):
const { parseCashierFilterParams } = await import('@/data/revenue-params');
const { channel, statuses, courtIds } = parseCashierFilterParams(params);

// After:
const { channel, statuses, courtIds } = parseCashierFilterParams(params);
```

- [ ] **Step 4.3: Remove the three helpers from `revenue/page.tsx`**

Delete lines 15-43 (venueToday, defaultFrom, defaultTo function bodies).

- [ ] **Step 4.4: Add `_lib/` import to `revenue/page.tsx`**

```ts
import { defaultFrom, defaultTo } from './_lib/date-range';
```

- [ ] **Step 4.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. If `parseCashierFilterParams` is flagged as unused, the destructure on line 80 was missed.

---

## Task 5: Fix `walk-in-dialog.tsx` (V16)

**Files:**

- Modify: `app/(protected)/cashier/pos/_components/modals/walk-in-dialog.tsx`

**Why:** code-format §14 — RHF + useTransition anti-pattern. The submit-pending UI must come from `formState.isSubmitting`, not `useTransition`.

- [ ] **Step 5.1: Remove the `useTransition` import and usage**

Edit `walk-in-dialog.tsx`:

1. Line 3: Remove `useTransition` from the React import:

   ```ts
   // Before:
   import { useTransition } from 'react';
   // After: (delete the line entirely — no other react imports needed)
   ```

2. Line 46: Delete the line `const [isPending, startTransition] = useTransition();`.

3. Lines 48-70: Replace the `onSubmit` body. Remove the `startTransition(async () => { ... })` wrapper:

```tsx
// Before (lines 48-70):
const onSubmit = handleSubmit(async (data: CreateWalkInProfileInput) => {
  startTransition(async () => {
    try {
      const result = await createWalkInProfile(data);
      if (result.type === ActionResult.SUCCESS) {
        reset();
        onCreated(result.profile);
      } else if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, msgs]) => {
          if (Array.isArray(msgs)) {
            msgs.forEach((m) =>
              setError(field as keyof CreateWalkInProfileInput, {
                message: m,
                type: 'server',
              })
            );
          }
        });
      } else {
        showErrorToast(result.message);
      }
    } catch (e) {
      showErrorToast('An error occurred. Please try again.');
    }
  });
});

// After:
const {
  handleSubmit,
  control,
  reset,
  setError,
  formState: { errors, isSubmitting },
} = useForm<CreateWalkInProfileInput>({
  resolver: zodResolver(createWalkInProfileSchema),
  defaultValues: {
    fullName: '',
    phoneNumber: '',
  },
});

const onSubmit = handleSubmit(async (data: CreateWalkInProfileInput) => {
  try {
    const result = await createWalkInProfile(data);
    if (result.type === ActionResult.SUCCESS) {
      reset();
      onCreated(result.profile);
    } else if (result.type === ActionResult.VALIDATION) {
      Object.entries(result.errors).forEach(([field, msgs]) => {
        if (Array.isArray(msgs)) {
          msgs.forEach((m) =>
            setError(field as keyof CreateWalkInProfileInput, {
              message: m,
              type: 'server',
            })
          );
        }
      });
    } else {
      showErrorToast(result.message);
    }
  } catch (e) {
    showErrorToast('An error occurred. Please try again.');
  }
});
```

4. Line 32-44: Update the `useForm` destructure to include `isSubmitting` from `formState` (the new destructure is shown in the "After" block above — replace the existing one).

5. Lines 144-158: The button uses `disabled={isPending}` and the `isPending ? 'Creating…' : 'Create Customer'` ternary. Replace both with `isSubmitting`:

```tsx
// Before:
<Button type="button" variant="outline" onClick={handleCancel} disabled={isPending}>
  Cancel
</Button>
<Button type="submit" disabled={isPending}>
  {isPending ? (
    <>
      <Loader2 className="mr-2 size-4 animate-spin" />
      Creating...
    </>
  ) : (
    'Create Customer'
  )}
</Button>

// After:
<Button type="button" variant="outline" onClick={handleCancel} disabled={isSubmitting}>
  Cancel
</Button>
<Button type="submit" disabled={isSubmitting}>
  {isSubmitting ? (
    <>
      <Loader2 className="mr-2 size-4 animate-spin" />
      Creating...
    </>
  ) : (
    'Create Customer'
  )}
</Button>
```

- [ ] **Step 5.2: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors. If `useTransition` is reported as unused, step 5.1 missed an import line.

---

## Task 6: Fix `pos/_components/` handler extractions (V7, V12, V13, V14)

**Files:**

- Modify: `app/(protected)/cashier/pos/_components/court-grid.tsx`
- Modify: `app/(protected)/cashier/pos/_components/modals/payment-dialog.tsx`
- Modify: `app/(protected)/cashier/pos/_components/customer-search-panel.tsx`
- Modify: `app/(protected)/cashier/pos/_components/time-slot-picker.tsx`

**Why:** code-format §11 — handlers belong above `return`, not inline JSX. Each of these has one inline `onClick={() => ...}` arrow that delegates to a named handler.

- [ ] **Step 6.1: Fix `court-grid.tsx` (V7) — multi-statement handler**

Lines 129-137 currently have:

```tsx
onClick={() => {
  if (status === 'closed') return;
  if (!hasFreeHours) return;
  onSelectCourt(court.uuid);
}}
```

Replace with:

```tsx
onClick = { handleSelect };
```

Add the named handler above `return` (after the existing handlers):

```ts
const handleSelect = () => {
  if (status === 'closed') return;
  if (!hasFreeHours) return;
  onSelectCourt(court.uuid);
};
```

Place `handleSelect` near the other handlers in the file (read the file first to find the existing handler block — typically just above `return`).

- [ ] **Step 6.2: Fix `payment-dialog.tsx` (V12)**

Line 135:

```tsx
onClick={() => handleMethodChange(method)}
```

Replace with:

```tsx
onClick={handleMethodChangeForButton(method)}
```

Wait — `handleMethodChange` already accepts a `method` argument. The inline arrow is just a closure to capture `method` from the map callback. Two options:

**Option A (preferred — keep it simple):** Replace the inline arrow with a method that takes the value from the button via a `data-*` attribute, or refactor the map callback to define a closure once.

**Option B (smaller diff):** Extract the inline arrow to a named local function inside the map callback:

```tsx
{
  methods.map((method) => {
    const handleMethodClick = () => handleMethodChange(method);
    return (
      <Button
        key={method}
        type="button"
        variant={selectedMethod === method ? 'default' : 'outline'}
        aria-pressed={selectedMethod === method}
        onClick={handleMethodClick}
        data-testid={`cashier-payment-method-${method}`}
        className="flex-1"
      >
        {method}
      </Button>
    );
  });
}
```

Use Option B. The named `handleMethodClick` satisfies §11.

- [ ] **Step 6.3: Fix `customer-search-panel.tsx` (V13)**

Line 87:

```tsx
onClick={() => handleSelect(customer)}
```

Apply the same Option-B pattern as 6.2:

```tsx
const handleClick = () => handleSelect(customer);
// ...
<button onClick={handleClick} ...>
```

Read the file to confirm the button context, then make the edit.

- [ ] **Step 6.4: Fix `time-slot-picker.tsx` (V14)**

Line 159:

```tsx
onClick={() => handleClick(hour)}
```

Same Option-B pattern:

```tsx
const handleSlotClick = () => handleClick(hour);
// ...
<button onClick={handleSlotClick} ...>
```

- [ ] **Step 6.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 7: Fix `bookings/_components/` (V2, V8, V9, V10, V15)

**Files:**

- Modify: `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`
- Modify: `app/(protected)/cashier/bookings/_components/bookings-pagination.tsx`
- Modify: `app/(protected)/cashier/bookings/_components/filter-strip.tsx`
- Modify: `app/(protected)/cashier/bookings/_components/upcoming-date-range.tsx`

**Why:** §1 (implicit-return map), §11 (inline handlers).

- [ ] **Step 7.1: Fix `bookings-tabs-client.tsx` (V2, V15)**

V2 — line 286:

```tsx
rows.map((b) => <BookingRow key={b.uuid} b={b} />);
```

Replace with:

```tsx
rows.map((b) => {
  return <BookingRow key={b.uuid} b={b} />;
});
```

V15 — line 210:

```tsx
onValueChange={(v) => switchTab(v as Tab)}
```

Replace with:

```tsx
onValueChange = { handleTabChange };
```

Add named handler above `return` (next to the existing `switchTab` function):

```ts
const handleTabChange = (v: string) => switchTab(v as Tab);
```

- [ ] **Step 7.2: Fix `bookings-pagination.tsx` (V8)**

Lines 79, 89, 103, 113:

```tsx
onClick={() => onPageChange(1)}
onClick={() => onPageChange(page - 1)}
onClick={() => onPageChange(page + 1)}
onClick={() => onPageChange(totalPages)}
```

Replace with named handlers:

```tsx
onClick = { handleFirst };
onClick = { handlePrev };
onClick = { handleNext };
onClick = { handleLast };
```

Add named handlers above `return`:

```ts
const handleFirst = () => onPageChange(1);
const handlePrev = () => onPageChange(page - 1);
const handleNext = () => onPageChange(page + 1);
const handleLast = () => onPageChange(totalPages);
```

Also line 56 has:

```tsx
<Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
```

Replace with:

```tsx
<Select value={String(pageSize)} onValueChange={handlePageSizeSelectChange}>
```

And add:

```ts
const handlePageSizeSelectChange = (v: string) => onPageSizeChange(Number(v));
```

- [ ] **Step 7.3: Fix `filter-strip.tsx` (V9)**

Lines 231, 237, 258, 284:

```tsx
onClick={() => toggleChannel('online')}
onClick={() => toggleChannel('walkin')}
onClick={() => toggleStatus(opt.value)}
onClick={() => toggleCourt(c.courtId)}
```

Replace with:

```tsx
onClick={handleToggleOnline}
onClick={handleToggleWalkin}
onClick={handleToggleStatus(opt.value)}
onClick={handleToggleCourt(c.courtId)}
```

Where each handler is defined above `return`:

```ts
const handleToggleOnline = () => toggleChannel('online');
const handleToggleWalkin = () => toggleChannel('walkin');
const handleToggleStatus = (value: BookingStatus) => () => toggleStatus(value);
const handleToggleCourt = (courtId: number) => () => toggleCourt(courtId);
```

Use Option-B-style curried handlers since the values come from `.map()` callbacks.

- [ ] **Step 7.4: Fix `upcoming-date-range.tsx` (V10)**

Lines 101-103 and 113-116:

```tsx
onClick={() => applyRange({ from: today, to: addDays(today, p.days) })}
onClick={() => {
  const start = startOfWeek(today, { weekStartsOn: 1 });
  applyRange({ from: start, to: addDays(start, 6) });
}}
```

Apply Option-B-style handlers per `.map()` callback. Each map callback should declare a local `handleClick` that captures the loop variables.

- [ ] **Step 7.5: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 8: Fix `revenue-client.tsx` (V1) and `reports-date-range.tsx` (V11)

**Files:**

- Modify: `app/(protected)/cashier/revenue/_components/revenue-client.tsx`
- Modify: `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx`

**Why:** §1 (implicit-return map) and §11 (inline handler).

- [ ] **Step 8.1: Fix `revenue-client.tsx` (V1)**

Line 321:

```tsx
rows.map((b) => <RevenueRow key={b.uuid} b={b} />);
```

Replace with:

```tsx
rows.map((b) => {
  return <RevenueRow key={b.uuid} b={b} />;
});
```

- [ ] **Step 8.2: Fix `reports-date-range.tsx` (V11)**

Lines 103-106:

```tsx
onOpenChange={(next) => { setOpen(next); if (next) setDraft(selected); }}
```

Extract to:

```tsx
onOpenChange = { handleOpenChange };
```

Add named handler above `return`:

```ts
const handleOpenChange = (next: boolean) => {
  setOpen(next);
  if (next) setDraft(selected);
};
```

Line 144:

```tsx
onClick={() => applyRange(p.range())}
```

Extract to:

```tsx
onClick={handleApplyPreset(p.range())}
```

Or use Option-B-style per `.map()` callback:

```ts
{methods.map((p) => {
  const handleClick = () => applyRange(p.range());
  return <button onClick={handleClick} ...>;
})}
```

Read the file first to find the surrounding context.

- [ ] **Step 8.3: Verify**

```bash
npm run lint
npx tsc --noEmit
```

Expected: zero errors.

---

## Task 9: Final verification — full test pass

- [ ] **Step 9.1: Lint clean**

```bash
npm run lint
```

Expected: zero errors, zero warnings.

- [ ] **Step 9.2: Typecheck clean**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 9.3: Build succeeds**

```bash
npm run build
```

Expected: build completes with zero errors. If a route complains about a missing import, a Task in 1-8 missed an import site.

- [ ] **Step 9.4: Existing Playwright tests still pass**

Run the cashier-area tests:

```bash
npx playwright test tests/cashier/
```

If there's no `tests/cashier/` directory, run the full suite:

```bash
npx playwright test
```

Expected: all tests pass. The refactor is structural only — same runtime behavior.

- [ ] **Step 9.5: Manual smoke check**

Open `http://localhost:3000/cashier/bookings`, `/cashier/dashboard`, `/cashier/revenue`, `/cashier/pos` in the dev server. Confirm each route renders without console errors and the filter/refresh buttons work.

---

## Self-Review Notes

**Spec coverage:**

- V1, V2 (JSX implicit returns) → Task 7.1, 8.1 ✓
- V3, V4, V5 (helpers in page files) → Tasks 2, 3, 4 ✓
- V6 (dynamic import) → Task 4.2 ✓
- V7-V15 (inline handlers) → Tasks 6, 7, 8 ✓
- V16 (RHF + useTransition) → Task 5 ✓
- V17 (schema location) → Task 1 ✓
- V18 (string-literal discriminator) → Task 3.2 ✓
- B1, B2, B3 (borderline) → not addressed, by design

**Type consistency:**

- `Tab`, `ChannelFilter`, `BookingStatus` types all flow from `_lib/query-parsers.ts` → `tab-fetcher.ts` → `page.tsx` correctly.
- `TabArgs` interface lives in `tab-fetcher.ts` and is exported.
- All import paths use the `@/` alias consistently.

**Placeholder scan:** No "TBD", "TODO", "similar to Task N" in the plan. Each step has explicit code blocks.

**Out-of-scope items (intentionally not addressed):**

- Unifying `venueToday` between `dashboard/_lib/date-range.ts` and `revenue/_lib/date-range.ts`
- B1 (borderline result-union-in-schema pattern) — project-wide, not a cashier-specific fix
- B2 (inline filter in `cashier/layout.tsx:16-19`) — borderline, low priority
- B3 (missing section comments in `cashier-dashboard-client.tsx`) — borderline

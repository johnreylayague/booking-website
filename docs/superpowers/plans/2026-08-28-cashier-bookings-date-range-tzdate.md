# Cashier Bookings Date-Range TZDate Migration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the manual timezone-offset arithmetic in `app/(protected)/cashier/bookings/_lib/date-range.ts` with `TZDate` from `@date-fns/tz`, consistent with the rest of the cashier section.

**Architecture:** Drop the local `todayInVenueTz()` and replace it with the existing `todayYmdPht()` from `@/utils/date-format` (already TZDate-based). Rewrite `addDaysVenue()` to parse and format via `TZDate`.

**Tech Stack:** `date-fns`, `@date-fns/tz`, `TZDate`

**Spec:** This is a bounded task — no formal spec. Design agreed in-chat: update `bookings/_lib/date-range.ts` to use `TZDate` matching the pattern in `cashier/dashboard/_lib/date-range.ts`.

---

## Global Constraints

- Use `TIME_ZONE = 'Asia/Manila'` from `@/constants/timezone`
- All date strings are `yyyy-MM-dd` format (ISO calendar date, no time component)
- No new dependencies — only `@date-fns/tz` (already in use in cashier dashboard)

---

## Task 1: Update `bookings/_lib/date-range.ts`

**Files:**

- Modify: `app/(protected)/cashier/bookings/_lib/date-range.ts`
- Consumes: `todayYmdPht` from `@/utils/date-format`, `TZDate` from `@date-fns/tz`, `TIME_ZONE` from `@/constants/timezone`, `addDays` from `date-fns`
- Produces: Same public API — `todayInVenueTz(): string`, `addDaysVenue(ymd: string, days: number): string`, `defaultUpcomingTo(): string`

**Interfaces:**

- Consumes: nothing from earlier tasks
- Produces: same three exported functions with identical signatures — callers in `page.tsx` (lines 72–78) require no changes

---

- [ ] **Step 1: Replace the file content with TZDate-based implementation**

The new file should look like this:

```ts
import { addDays, format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { todayYmdPht } from '@/utils/date-format';

export const DEFAULT_UPCOMING_DAYS = 30;

/**
 * "Today" in Asia/Manila as yyyy-MM-dd.
 * Already exported by `@/utils/date-format` as `todayYmdPht()`; import it here
 * so callers (page.tsx) keep their existing `todayInVenueTz()` reference.
 */
export function todayInVenueTz(): string {
  return todayYmdPht();
}

export function addDaysVenue(fromYmd: string, days: number): string {
  // Parse yyyy-MM-dd as a midnight datetime in venue TZ, add days, format back.
  return format(
    addDays(new TZDate(`${fromYmd}T00:00:00`, TIME_ZONE), days),
    'yyyy-MM-dd'
  );
}

export function defaultUpcomingTo(): string {
  return addDaysVenue(todayInVenueTz(), DEFAULT_UPCOMING_DAYS);
}
```

Write the file with this exact content.

- [ ] **Step 2: Verify the file compiles**

Run: `npx tsc --noEmit app/(protected)/cashier/bookings/_lib/date-range.ts`
Expected: No errors. If errors about missing types, run `npm run build` to surface any real issues.

- [ ] **Step 3: Verify `page.tsx` still imports `todayInVenueTz` without changes**

Confirm `app/(protected)/cashier/bookings/page.tsx:9` still reads:

```ts
import { todayInVenueTz } from './_lib/date-range';
```

No changes needed there.

- [ ] **Step 4: Commit**

```bash
git add app/(protected)/cashier/bookings/_lib/date-range.ts
git commit -m "refactor(cashier/bookings): use TZDate instead of manual offset in date-range"
```

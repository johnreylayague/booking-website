# Cashier Bookings Date-Range TZDate Migration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the manual timezone-offset arithmetic in `app/(protected)/cashier/bookings/_lib/date-range.ts` with `TZDate` from `@date-fns/tz`, consistent with the rest of the cashier section. Remove the local `todayInVenueTz()` wrapper entirely — callers import `todayYmdPht()` directly from `@/utils/date-format`.

**Architecture:** `addDaysToYmd()` is rewritten to use `TZDate`. `page.tsx` is updated to import `todayYmdPht` directly from `@/utils/date-format` instead of the now-deleted `todayInVenueTz` export.

**Tech Stack:** `date-fns`, `@date-fns/tz`, `TZDate`

**Spec:** This is a bounded task — no formal spec. Design agreed in-chat: update `bookings/_lib/date-range.ts` to use `TZDate` matching the pattern in `cashier/dashboard/_lib/date-range.ts`.

---

## Global Constraints

- Use `TIME_ZONE = 'Asia/Manila'` from `@/constants/timezone`
- All date strings are `yyyy-MM-dd` format (ISO calendar date, no time component)
- No new dependencies — only `@date-fns/tz` (already in use in cashier dashboard)

---

## Task 1: Rewrite `bookings/_lib/date-range.ts`

**Files:**

- Modify: `app/(protected)/cashier/bookings/_lib/date-range.ts` — remove `todayInVenueTz`, keep `addDaysToYmd` and `defaultUpcomingTo`
- Modify: `app/(protected)/cashier/bookings/page.tsx:9` — switch `todayInVenueTz` import to `todayYmdPht` from `@/utils/date-format`

**Interfaces:**

- Consumes: `todayYmdPht` from `@/utils/date-format`, `TZDate` from `@date-fns/tz`, `TIME_ZONE` from `@/constants/timezone`, `addDays` from `date-fns`
- Produces: `addDaysToYmd(ymd: string, days: number): string`, `defaultUpcomingTo(): string`. `todayInVenueTz` removed — callers use `todayYmdPht` directly from `@/utils/date-format`.

---

- [ ] **Step 1: Replace `date-range.ts` content**

```ts
import { addDays, format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { todayYmdPht } from '@/utils/date-format';

export const DEFAULT_UPCOMING_DAYS = 30;

export function addDaysToYmd(fromYmd: string, days: number): string {
  // Parse yyyy-MM-dd as a midnight datetime in venue TZ, add days, format back.
  return format(
    addDays(new TZDate(`${fromYmd}T00:00:00`, TIME_ZONE), days),
    'yyyy-MM-dd'
  );
}

export function defaultUpcomingTo(): string {
  return addDaysToYmd(todayYmdPht(), DEFAULT_UPCOMING_DAYS);
}
```

Write this exact content to `app/(protected)/cashier/bookings/_lib/date-range.ts`.

- [ ] **Step 2: Update `page.tsx` import**

In `app/(protected)/cashier/bookings/page.tsx:9`, change:

```ts
// Before
import { defaultUpcomingTo, todayInVenueTz } from './_lib/date-range';

// After
import { defaultUpcomingTo } from './_lib/date-range';
import { todayYmdPht } from '@/utils/date-format';
```

Then replace all three call sites in `page.tsx`:

- Line 72: `const today = todayInVenueTz();` → `const today = todayYmdPht();`
- Line 73: `const upcomingFrom = isISODate(params.from ?? '') ? (params.from ?? '') : today;` (no change needed — uses `today` variable)
- Line 84: `redirect(\`/cashier/bookings?tab=upcoming&from=${today}&to=${defaultUpcomingTo()}\`);`(no change —`defaultUpcomingTo` is still from date-range)

- [ ] **Step 3: Verify compilation**

Run: `npx tsc --noEmit`
Expected: No errors related to `date-range`, `todayYmdPht`, or `page.tsx`.

- [ ] **Step 4: Commit**

```bash
git add app/(protected)/cashier/bookings/_lib/date-range.ts app/(protected)/cashier/bookings/page.tsx
git commit -m "refactor(cashier/bookings): use TZDate in date-range; import todayYmdPht directly"
```

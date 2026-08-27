# Cashier Reports Dashboard PHT Timezone Fix

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx` speak PHT end-to-end by importing `phtMidnight` / `formatYmdPht` from `@/utils/date-format` directly. No aliases, no `as` re-exports.

**Architecture:** Delete the buggy local `parseISODate` / `toISODate` helpers and call the shared TZ-aware utilities from `utils/date-format.ts` at the only call site. Rewrite `startOfToday` and `daysAgo` in the local helper so they're anchored to PHT midnight (not browser local). The local helper file still has a purpose — it owns the dashboard's range logic — so it stays, just slimmer.

**Tech Stack:** Next.js 16 App Router, TypeScript, `@date-fns/tz` (already a dep). No new dependencies.

**Spec:** This file (no separate design doc — the spec is the conversation trail and this plan).

---

## Context — Why this change

`app/(protected)/cashier/dashboard/_components/reports-date-range.tsx` receives `from` / `to` as PHT calendar dates (`yyyy-MM-dd`) from the server (computed via `TZDate.tz(TIME_ZONE)` in `app/(protected)/cashier/dashboard/_lib/date-range.ts:8-14`).

The component parses those strings with a local helper that creates a `Date` at **browser-local midnight**:

```ts
// app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts:4-7
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d); // ← local midnight, NOT PHT midnight
}
```

```ts
// app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts:9-11
export function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd'); // ← local format, NOT PHT format
}
```

For a cashier in Manila on a PHT browser this is fine by coincidence. For anyone whose browser TZ differs from Asia/Manila, dates can shift:

- Server sends `to="2026-08-27"` (Aug 27 PHT). UTC-8 user parses `new Date(2026, 7, 27)` → Aug 27 00:00 PST = Aug 27 16:00 PHT. Calendar "disabled after today" uses `startOfToday()` which is local → could be Aug 26 PST while PHT is Aug 27. The user could pick dates the server considers in the future.
- Calendar's preset "Last 7 days" computes `daysAgo(7)` from local today, formatted via `toISODate` in local TZ. The resulting string represents the user's local day, but the server interprets it as PHT. Off by the TZ offset.

`utils/date-format.ts` already has the correct TZ-aware implementations:

```ts
// utils/date-format.ts:65-68
export function phtMidnight(ymd: string): Date {
  return new TZDate(`${ymd}T00:00:00`, TIME_ZONE);
}

// utils/date-format.ts:60-63
export function formatYmdPht(d: Date): string {
  return format(new TZDate(d.getTime(), TIME_ZONE), 'yyyy-MM-dd');
}
```

The fix is to use these at the call site — no aliases, no `as` re-exports.

---

## Scope

**In scope:**

- `app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts`
- `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx`

**Out of scope (same bug exists, separate plan):**

- `app/(protected)/cashier/bookings/_lib/upcoming-range-helpers.ts` — also defines `parseISODate` with the same comment and same bug. Apply the same pattern in a follow-up.
- `app/(protected)/cashier/bookings/_components/upcoming-date-range.tsx` — uses `startOfToday` from `date-fns` (local TZ) and `format(date, 'yyyy-MM-dd')` (local TZ). Three sites of the same bug; deserves its own plan to avoid bundling two scopes.

---

## File Structure

| File                                                                   | Role                    | Change                                                                                                                                |
| ---------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts`      | Dashboard range helpers | **Remove** `parseISODate`, `toISODate`. **Rewrite** `startOfToday`, `daysAgo` to anchor on PHT.                                       |
| `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx` | Range picker UI         | **Import** `phtMidnight`, `formatYmdPht` from `@/utils/date-format` directly. Use them at the four sites (parse twice, format twice). |

No new files. No new dependencies. No DB changes.

---

## Global Constraints

- **No aliases.** Do NOT write `export const parseISODate = phtMidnight` or `export { phtMidnight as parseISODate }`. Call sites import the shared util directly.
- **No behavior change for the PHT-browsing cashier.** The string round-trip still produces the same `from`/`to` values they had before — only users in non-PHT browsers see different (correct) results.
- **Verify with:** `npx tsc --noEmit` and `npx eslint <files>`. The pre-existing error in `actions/revenue-actions.ts:11` is unrelated and may be ignored.
- **Focused commit:** one commit, one purpose ("fix: use PHT-aware date helpers in reports dashboard").
- **Back-compat:** Don't touch the bookings folder in this plan (out of scope, separate plan).

---

## Task 1: Slim down `reports-range-helpers.ts`

**Files:**

- Modify: `app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts` (full rewrite — file is 23 lines)

**Interfaces:**

- Consumes: `formatYmdPht`, `phtMidnight`, `todayYmdPht` from `@/utils/date-format`. `TZDate` from `@date-fns/tz`. `TIME_ZONE` from `@/constants/timezone`.
- Produces:
  - `export function startOfToday(): Date` — returns PHT midnight on the current PHT day.
  - `export function daysAgo(days: number): Date` — `days` calendar days before PHT today.
  - (No `parseISODate`, no `toISODate` — those move to call sites.)

- [ ] **Step 1: Replace the file contents**

Open `app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts`. Replace the entire file with:

```ts
import { TZDate } from '@date-fns/tz';
import { todayYmdPht } from '@/utils/date-format';

/**
 * PHT midnight on the current PHT day. Matches the server's
 * `todayYmdPht()` so client and server agree on what "today" is.
 */
export function startOfToday(): Date {
  return new TZDate(`${todayYmdPht()}T00:00:00`, 'Asia/Manila');
}

/**
 * `days` calendar days before PHT today. Mutates a TZ-anchored Date so
 * DST-like boundary cases (rare in PHT) still land on PHT midnight.
 */
export function daysAgo(days: number): Date {
  const d = startOfToday();
  d.setDate(d.getDate() - days);
  return d;
}
```

Note: hard-coding `'Asia/Manila'` here matches the constant `TIME_ZONE` in `@/constants/timezone.ts:10` and keeps the helper dependency-light. If you prefer importing the constant instead, swap it — both are correct, the import is slightly more verbose.

- [ ] **Step 2: Verify imports compile**

Run: `npx tsc --noEmit`

Expected: same single pre-existing error in `actions/revenue-actions.ts:11`. No new errors.

If `reports-range-helpers.ts` or any other file reports `parseISODate` / `toISODate` as missing — that's expected; Task 2 fixes the call sites.

- [ ] **Step 3: Verify lint passes on the file**

Run: `npx eslint 'app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts'`

Expected: clean exit.

- [ ] **Step 4: Commit (do NOT commit yet — bundle with Task 2)**

Leave changes uncommitted. Task 2's commit covers both files.

---

## Task 2: Switch `reports-date-range.tsx` to direct imports

**Files:**

- Modify: `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx` (lines 18-23 import block; lines 62-65 parse; lines 72-75 format; line 90 preset check)

**Interfaces:**

- Consumes: `phtMidnight`, `formatYmdPht` from `@/utils/date-format`. `parseISODate`, `toISODate` are GONE from the local helper — import them from the shared util.
- Produces: same UI behavior, but every date string is parsed/serialized in PHT instead of browser-local.

- [ ] **Step 1: Update the import block (lines 18-23)**

Before:

```ts
import {
  parseISODate,
  toISODate,
  startOfToday,
  daysAgo,
} from '../_lib/reports-range-helpers';
```

After:

```ts
import { startOfToday, daysAgo } from '../_lib/reports-range-helpers';
import { phtMidnight, formatYmdPht } from '@/utils/date-format';
```

- [ ] **Step 2: Update the parse site (lines 62-65)**

Before:

```ts
const selected: DateRange = {
  from: parseISODate(from),
  to: parseISODate(to),
};
```

After:

```ts
const selected: DateRange = {
  from: phtMidnight(from),
  to: phtMidnight(to),
};
```

- [ ] **Step 3: Update the apply site (lines 72-75)**

Before:

```ts
params.set('from', toISODate(range.from));
params.set('to', toISODate(range.to));
```

After:

```ts
params.set('from', formatYmdPht(range.from));
params.set('to', formatYmdPht(range.to));
```

- [ ] **Step 4: Update the activePreset check (line 90)**

Before:

```ts
return toISODate(r.from) === from && toISODate(r.to) === to;
```

After:

```ts
return formatYmdPht(r.from) === from && formatYmdPht(r.to) === to;
```

- [ ] **Step 5: Verify typecheck is clean for this file**

Run: `npx tsc --noEmit`

Expected: same single pre-existing error in `actions/revenue-actions.ts:11`. No new errors. No `parseISODate` / `toISODate` "not exported" errors anywhere.

- [ ] **Step 6: Verify lint passes on the file**

Run: `npx eslint 'app/(protected)/cashier/dashboard/_components/reports-date-range.tsx'`

Expected: clean exit.

- [ ] **Step 7: Spot-check by reading the final file**

Open `app/(protected)/cashier/dashboard/_components/reports-date-range.tsx`. Confirm:

- Line ~20 has `import { phtMidnight, formatYmdPht } from '@/utils/date-format';`
- No reference to `parseISODate` or `toISODate` anywhere
- Four usages: two `phtMidnight(...)`, two `formatYmdPht(...)`

- [ ] **Step 8: Commit**

```bash
git add 'app/(protected)/cashier/dashboard/_lib/reports-range-helpers.ts' 'app/(protected)/cashier/dashboard/_components/reports-date-range.tsx'
git commit -m "fix(cashier-reports): anchor dashboard range to PHT via shared utils"
```

---

## Self-Review

**Spec coverage:**

- [x] Delete buggy local `parseISODate` / `toISODate` — Task 1 step 1, Task 2 steps 1-4.
- [x] Call sites import shared utils directly (no `as` aliases) — Task 2 steps 1-4 use bare `phtMidnight` / `formatYmdPht` imports.
- [x] `startOfToday` / `daysAgo` use PHT — Task 1 step 1 rewrites both against `todayYmdPht()`.
- [x] Verify typecheck + lint — Task 1 step 2-3, Task 2 step 5-6.

**Placeholder scan:** No "TBD", "TODO", "similar to Task N", or unspecified test code. Code blocks are complete.

**Type / name consistency:**

- `phtMidnight(ymd: string): Date` — defined in `utils/date-format.ts:65-68`. Imported here. ✓
- `formatYmdPht(d: Date): string` — defined in `utils/date-format.ts:60-63`. Imported here. ✓
- `startOfToday(): Date` — defined locally in `reports-range-helpers.ts` (Task 1). Imported here (line ~20). ✓
- `daysAgo(days: number): Date` — defined locally. Imported here. ✓

No name drift between tasks.

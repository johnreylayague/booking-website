# Remove Cashier "Online" Tab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drop the unused "Online" tab from `/cashier/bookings` so the cashier view exposes only Today's and Upcoming. The Online filter (`customerEmail !== null`) is redundant with Today's for the cashier workflow.

**Architecture:** Pure removal. No new components, no API changes, no schema changes. The `Tab` union narrows from three values to two; the `fetchTabRows` function drops its `online` branch and the rest of the page logic, validation, and pagination math stay byte-for-byte identical.

**Tech Stack:** Next.js 15 App Router (server components), React 19, TypeScript, Playwright.

**Spec:** None — this is a bounded removal in code that already exists. Decisions trace to the brainstorming turn in the conversation log; the related pagination spec lives at `docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md` and is updated as part of this work to reflect the new tab count.

## Global Constraints

- **Two tabs only** after this change: `upcoming` and `today`. Default tab on a bare `/cashier/bookings` URL stays `today`.
- **`?tab=online` URLs after deploy** must not 500. Treat `online` as invalid → fall back to `today` (the existing `VALID_TABS.includes` pattern already does this).
- **No amendment of prior commits.** Single new commit on `21-cashier-pagination` once all tasks are verified.
- **No drive-by edits.** Touch only the four files listed under Affected Files.
- **`docs/notes/code-format.md` still applies.** Read it before any code edit.

---

## Affected Files

| File | Change |
| ---- | ------ |
| `app/(protected)/cashier/bookings/page.tsx` | Drop `'online'` from `Tab` union and `VALID_TABS`; remove the `online` branch in `fetchTabRows`. |
| `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx` | Drop `'online'` from `Tab` union and `TAB_LABELS`; the `TabsList` loop renders the remaining two automatically. |
| `tests/cashier-bookings-pagination.spec.ts` | Drop the `'online'` tab from the URL-wait and the tab-traversal loop. |
| `docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md` | Reword the four lines that mention "three tabs" / "Online" to reflect the two-tab reality. |

No file is created. No file is renamed. No file is deleted.

---

## Task 1: Remove Online from `page.tsx`

**Files:**
- Modify: `app/(protected)/cashier/bookings/page.tsx:14-15,29-40`

- [ ] **Step 1: Edit `page.tsx`**

Two surgical edits, in order:

**Edit A — narrow the `Tab` union and `VALID_TABS` (lines 14–15):**

```diff
-type Tab = 'online' | 'upcoming' | 'today';
-const VALID_TABS: Tab[] = ['online', 'upcoming', 'today'];
+type Tab = 'upcoming' | 'today';
+const VALID_TABS: Tab[] = ['upcoming', 'today'];
```

**Edit B — drop the `online` branch from `fetchTabRows` (lines 29–40):**

```diff
-  if (tab === 'online') {
-    // Online reservations: userId IS NOT NULL (customers only).
-    // For MVP, show today's online bookings; the action can be extended later
-    // to accept a date range or a dedicated "online" flag.
-    const { items } = await getCashierBookingsAction({
-      date: today,
-      status: 'all',
-      page: 1,
-      pageSize: 200,
-    });
-    return items.filter((b) => b.customerEmail !== null);
-  }
-
   if (tab === 'upcoming') {
```

The remaining `fetchTabRows` body now has only `upcoming` and the implicit `today` fallthrough. Nothing else in the file references the removed branch.

- [ ] **Step 2: Type-check the change**

Run:
```bash
npx tsc --noEmit
```

Expected: zero errors. The `Tab` union narrowing and the deleted branch are the only type-affecting changes; both simplify rather than introduce new types.

- [ ] **Step 3: Verify the file still compiles in isolation**

No commit yet — Task 2, 3, 4 land before the single commit.

---

## Task 2: Remove Online from `bookings-tabs-client.tsx`

**Files:**
- Modify: `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:31-37`

- [ ] **Step 1: Edit `bookings-tabs-client.tsx`**

Single edit, lines 31–37:

```diff
-type Tab = 'online' | 'upcoming' | 'today';
+type Tab = 'upcoming' | 'today';

 const TAB_LABELS: Record<Tab, string> = {
-  online: 'Online',
   upcoming: 'Upcoming',
   today: "Today's",
 };
```

The `TabsList` render loop (lines 159–165) iterates `Object.keys(TAB_LABELS)` so it automatically drops the Online trigger with no separate edit.

- [ ] **Step 2: Type-check**

Run:
```bash
npx tsc --noEmit
```

Expected: zero errors. `TAB_LABELS: Record<Tab, string>` enforces that every `Tab` value has a label, so removing `'online'` from both places in one edit keeps the type satisfied.

---

## Task 3: Update Playwright spec

**Files:**
- Modify: `tests/cashier-bookings-pagination.spec.ts:175,195`

- [ ] **Step 1: Drop the `'online'` URL-wait in the "switching tabs clears the page number" test**

Current code at line 175:
```ts
await page.waitForURL((url) => url.searchParams.get('tab') === 'online');
```

The test as written clicks the "Online" tab (line 174) and asserts the URL moves to `?tab=online`. With the tab gone, the test must click a tab that still exists — "Upcoming" — and assert the URL moves to `?tab=upcoming`. The page-reset assertion (`page` param is null, `start === 1`) is tab-agnostic and stays.

```diff
-    await page.getByRole('tab', { name: 'Online' }).click();
-    await page.waitForURL((url) => url.searchParams.get('tab') === 'online');
+    await page.getByRole('tab', { name: 'Upcoming' }).click();
+    await page.waitForURL((url) => url.searchParams.get('tab') === 'upcoming');
```

- [ ] **Step 2: Drop `'online'` from the tab-traversal loop**

Current code at line 195:
```ts
for (const tab of ['today', 'upcoming', 'online']) {
```

```diff
-    for (const tab of ['today', 'upcoming', 'online']) {
+    for (const tab of ['today', 'upcoming']) {
```

The loop body is unchanged. With the Online iteration gone, the comment block above (lines 200–204) that explained why the empty-state guard exists still applies — an Upcoming tab with no future bookings hits the same path. No edit to the comment.

- [ ] **Step 3: Confirm the spec is the only test affected**

Run:
```bash
grep -rn "'online'" tests/
```

Expected: no matches inside `tests/`. (A `grep` against the whole repo would still hit `tests/cashier-booking.spec.ts`, which is a separate spec targeting a different URL — verify there are no `?tab=online` references in any spec.)

---

## Task 4: Update the design spec doc

**Files:**
- Modify: `docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md:9,22,62,105,222,236`

Four small edits, no content additions:

- [ ] **Step 1: Reword the problem statement (line 9)**

```diff
-`/cashier/bookings` has three tabs — Online, Upcoming, Today's — and none of them paginate. Every tab fetches up to 200 rows (`app/(protected)/cashier/bookings/page.tsx:37,53,63`) and renders all of them in one table.
+`/cashier/bookings` has two tabs — Upcoming and Today's — and neither paginates. Both tabs fetch up to 200 rows (`app/(protected)/cashier/bookings/page.tsx:53,63`) and render all of them in one table.
```

- [ ] **Step 2: Reword the "No change to tab semantics" non-goal (line 22)**

```diff
-- **No change to tab semantics.** Which bookings appear under Online / Upcoming / Today's is untouched.
+- **No change to tab semantics.** Which bookings appear under Upcoming and Today's is untouched.
```

- [ ] **Step 3: Reword the empty-state justification (line 62)**

```diff
-`venues-pagination.tsx:37` reads `(page - 1) * pageSize + 1` unguarded, which renders "Showing 1 to 0 of 0 results" on an empty set. The cashier tabs hit the empty case routinely (an Online tab with no online bookings today), so the guard is worth the divergence.
+`venues-pagination.tsx:37` reads `(page - 1) * pageSize + 1` unguarded, which renders "Showing 1 to 0 of 0 results" on an empty set. The cashier tabs hit the empty case routinely (an Upcoming tab with no future bookings), so the guard is worth the divergence.
```

- [ ] **Step 4: Reword the "Online filters after the query returns" callout (line 105)**

```diff
-- **Online** filters `customerEmail !== null` in the page (`page.tsx:39`), after `getCashierBookingsAction` has already returned.
-- **Upcoming** filters `startAt > now` inside the service (`services/booking-service.ts:264-277`), after `findCashierBookingsForDate` has returned.
+- **Upcoming** filters `startAt > now` inside the service (`services/booking-service.ts:264-277`), after `findCashierBookingsForDate` has already returned.
```

The "Slice after filtering" paragraph that follows (lines 101–108) drops its second bullet. The slice-still-in-page rationale reduces to: Upcoming filters *inside* the service while pagination slices *outside*, so the slice must happen after the query to keep `total` honest. That is the meaning now; no rewrite of the surrounding paragraph is needed.

- [ ] **Step 5: Reword the seed-data profile note (line 222)**

```diff
-- The Online tab's `customerEmail !== null` filter resolves through `profile.userId → user.email`, so a booking is "online" only when its profile has a linked user. Profile ids 3, 4, 7 have one; 5, 6 (walk-ins) do not.
+- Profile 5 is a walk-in profile (no linked user); profiles 3, 4, 7 do have a linked user. The seed data in `tests/cashier-bookings-pagination.spec.ts` uses profile 5 deliberately so it cannot skew any email-based filter.
```

(Without the Online tab, the profile-3/4/7 detail is dead weight. The walk-in profile id is still relevant to the seed's "won't show up in any email filter" guarantee.)

- [ ] **Step 6: Reword the empty-state invariant comment in the test section (line 236)**

```diff
-9. **Summary is always arithmetically consistent** — on each of the three tabs, assert that either `total === 0 && start === 0 && end === 0`, or `end - start + 1 === visible row count`. This is what proves the empty-state guard on `startItem`; the Online tab cannot be forced empty by URL, so this invariant covers the zero case wherever it occurs.
+9. **Summary is always arithmetically consistent** — on each tab, assert that either `total === 0 && start === 0 && end === 0`, or `end - start + 1 === visible row count`. This is what proves the empty-state guard on `startItem`; an Upcoming tab with no future bookings is the canonical empty case, so this invariant covers the zero path.
```

---

## Task 5: Verify

- [ ] **Step 1: Lint**

Run:
```bash
npm run lint
```

Expected: zero new errors. The repo's lint config treats unused imports as errors; the edits do not introduce any.

- [ ] **Step 2: Run the affected Playwright spec**

Run:
```bash
npx playwright test tests/cashier-bookings-pagination.spec.ts
```

Expected: all remaining tests pass. The two edits in Task 3 keep the spec's coverage intact on the two remaining tabs (default rows, next page, last page, prev/first, boundary disabling, page size reset, tab switch reset, pageSize persistence, arithmetic consistency on each tab, out-of-range page clamp).

- [ ] **Step 3: Confirm no other spec references `?tab=online`**

Run:
```bash
grep -rn "tab=online\|tab.*online\|'online'" tests/
```

Expected: no matches in `tests/`. The cashier-booking and cashier-sweep-completion specs target the booking creation / sweep flows, not the tab URL, and must not be touched.

---

## Task 6: Commit

- [ ] **Step 1: Stage the four files**

Run:
```bash
git add \
  'app/(protected)/cashier/bookings/page.tsx' \
  'app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx' \
  tests/cashier-bookings-pagination.spec.ts \
  docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md
```

- [ ] **Step 2: Commit with a single message**

Run:
```bash
git commit -m "refactor(cashier-bookings): drop unused online tab"
```

Expected: clean commit, no amend, no `Co-Authored-By` trailer (matches CLAUDE.md).

---

## Risks

- **Stale `?tab=online` links** in browser history, bookmarks, or shared URLs land on Today's (the `VALID_TABS.includes` fallback). Behavior is correct, not a crash.
- **Online-only assertion coverage removed.** The spec at Task 3 step 2 originally iterated through `['today', 'upcoming', 'online']` to prove arithmetic consistency on the empty case. Without the Online iteration, the empty path is only exercised when Upcoming has no future bookings — which is database-state-dependent. If that becomes flaky, the right fix is a deterministic empty-state unit test on `BookingsPagination`, not a reintroduction of the tab.
- **Pagination known-limitation references.** `Known limitations #1` in the design doc (lines 207–212 of the original) still mentions "the Online and Upcoming filters"; that sentence collapses to "the Upcoming filter" after this change. Acceptable drift — the limitation text is more accurate, not less, when the Online filter is gone. No edit needed in this plan.

---

## Verification Strategy

- **Static gates:** `npx tsc --noEmit`, `npm run lint`. Both must pass before commit.
- **Behavioural gate:** `npx playwright test tests/cashier-bookings-pagination.spec.ts`. Must pass.
- **End-of-task MCP error gate** (per `engineering-workflow`):
  - `mcp__next-devtools__nextjs_index` → discover running dev server.
  - `mcp__next-devtools__nextjs_call --toolName=get_errors` → `configErrors: []` AND `sessionErrors: []`.
  - `mcp__mysql__test_connection` → `connected: true`.
  - `mcp__mysql__run_select_query --query="SELECT 1 AS ok"` → single row, `ok = 1`.
- **Manual smoke:** `/cashier/bookings` renders Today's and Upcoming tabs only; `/cashier/bookings?tab=online` falls back to Today's; pagination chevrons still work on both tabs.

---

## Deviations

(empty until implementation begins)
# Spec: Per-tab pagination on /cashier/bookings

**Date:** 2026-08-14
**Branch:** `21-cashier-pagination`
**Scope:** add `/admin/venues`-style pagination to each of the three tabs on `/cashier/bookings`. Two new components, two modified files, one new Playwright spec.

## Problem

`/cashier/bookings` has three tabs — Online, Upcoming, Today's — and none of them paginate. Every tab fetches up to 200 rows (`app/(protected)/cashier/bookings/page.tsx:37,53,63`) and renders all of them in one table. On a busy day the cashier scrolls a 200-row table looking for one booking.

Every comparable admin surface in the repo already paginates: `/admin/venues`, `/admin/courts`, `/admin/bookings`, and all four `/admin/rbac` tabs.

## Goal

Each tab gets the same pagination control `/admin/venues` uses, driven by the same `?page` / `?pageSize` URL contract, showing the same "Showing X to Y of Z results" summary and the same first/prev/next/last chevrons with a 10/25/50 rows-per-page selector.

## Non-goals

- **No search box.** `/admin/venues` has one; this spec does not add one to the cashier page. Separate request if wanted.
- **No change to the 200-row fetch cap.** Tabs with more than 200 matching bookings still truncate. See Known limitations.
- **No fix to the `getCashierBookingsPage` double-slice.** See Known limitations.
- **No change to tab semantics.** Which bookings appear under Online / Upcoming / Today's is untouched.
- **No shared-component refactor.** `/admin/venues` uses its own `VenuesPagination` pair rather than the shared `DataTablePagination`; this spec mirrors venues as asked and does not unify the two.

## The pattern being mirrored

`/admin/venues` (`app/(protected)/admin/venues/page.tsx:16-45,100-105`):

| Layer | File | Responsibility |
|---|---|---|
| URL contract | `page.tsx:17-21` | `searchParams: { page?, pageSize?, search? }` |
| Parse + clamp | `page.tsx:32-37` | `page = max(1, parseInt)`, `pageSize` clamped to 10–100, default 10 |
| Data | `getVenuesPaginated` | returns `{ items, total, totalPages }` |
| URL writer | `venues-pagination-client.tsx` | `'use client'`, `router.push` preserving other params |
| Presentation | `venues-pagination.tsx` | chevrons + "Page X of Y" + rows-per-page `Select` |

The cashier page reproduces all five layers, with the data layer supplied by the existing `fetchTabRows` rather than a new query function.

## Design

### 1. New: `_components/bookings-pagination.tsx`

Presentational, `'use client'`. A verbatim copy of `venues-pagination.tsx` with the component and props interface renamed (`BookingsPagination` / `BookingsPaginationProps`). Identical markup, identical `PAGE_SIZE_OPTIONS = [10, 25, 50]`, identical aria-labels.

```ts
interface BookingsPaginationProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}
```

One deliberate deviation from the venues copy: `startItem` guards the empty case.

```ts
const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
```

`venues-pagination.tsx:37` reads `(page - 1) * pageSize + 1` unguarded, which renders "Showing 1 to 0 of 0 results" on an empty set. The cashier tabs hit the empty case routinely (an Online tab with no online bookings today), so the guard is worth the divergence. `DataTablePagination` already does exactly this at `data-table-pagination.tsx:79`, so the guarded form is the established repo behavior, not an invention.

### 2. New: `_components/bookings-pagination-client.tsx`

URL writer, `'use client'`. A verbatim copy of `venues-pagination-client.tsx`. It reads `window.location.search`, so the `tab` param survives every page and pageSize change with no extra code.

```ts
const handlePageChange    = (n: number) => updateParams({ page: String(n) });
const handlePageSizeChange = (n: number) => updateParams({ pageSize: String(n), page: '1' });
```

### 3. Modified: `page.tsx`

**Search params** — extend the existing interface:

```ts
interface PageProps {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    pageSize?: string;
  }>;
}
```

**Parse + clamp** — mirroring `admin/venues/page.tsx:32-36`:

```ts
const page = Math.max(1, parseInt(params.page ?? '1', 10));
const pageSize = Math.max(
  DEFAULT_PAGE_SIZE,
  Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
);
```

`DEFAULT_PAGE_SIZE` changes from its current unused value of `20` (`page.tsx:7`) to `10`, matching venues and the rows-per-page options.

Note the venues formula's behavior, reproduced verbatim: the outer `Math.max(DEFAULT_PAGE_SIZE, …)` makes 10 a floor, so `?pageSize=5` clamps up to 10. Since the selector only offers 10/25/50, this is unreachable through the UI and is preserved for fidelity with the mirrored source.

**Slice after filtering** — this is the one place the cashier page must diverge structurally from venues, and the reason is specific.

Venues paginates inside the database: `getVenuesPaginated` issues `skip`/`take` and a matching `count`. The cashier tabs cannot, because two of the three apply their filter *after* the query returns:

- **Online** filters `customerEmail !== null` in the page (`page.tsx:39`), after `getCashierBookingsAction` has already returned.
- **Upcoming** filters `startAt > now` inside the service (`services/booking-service.ts:264-277`), after `findCashierBookingsForDate` has returned.

Paginating before those filters would produce a wrong `total` and short pages — request 10 rows, the filter drops 4, the user sees 6 on a page claiming 10. So the slice happens in `page.tsx` on the already-filtered array:

```ts
const allRows = await fetchTabRows(tab);

const total = allRows.length;
const totalPages = Math.max(1, Math.ceil(total / pageSize));
const safePage = Math.min(page, totalPages);
const start = (safePage - 1) * pageSize;
const rows = allRows.slice(start, start + pageSize);
```

`safePage` clamps a `?page=` beyond the end (from a stale link, or a tab switch that outlives the row count) down to the last real page, so the table never renders empty with a live "next" affordance. `totalPages` floors at 1 so an empty tab reads "Page 1 of 1" rather than "Page 1 of 0".

`fetchTabRows` is unchanged.

**Render** — pass the four new props through:

```tsx
<BookingsTabsClient
  defaultTab={tab}
  rows={rows}
  page={safePage}
  pageSize={pageSize}
  total={total}
  totalPages={totalPages}
/>
```

### 4. Modified: `_components/bookings-tabs-client.tsx`

**Props** — four additions:

```ts
{
  defaultTab: Tab;
  rows: CashierBookingRowDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
```

**Tab switch resets the page** (`bookings-tabs-client.tsx:122-129`). The current `switchTab` copies the whole query string and sets `tab`, which would carry `page=3` onto a tab that has one page. Add a `page` delete:

```ts
function switchTab(tab: Tab) {
  setActiveTab(tab);
  startTransition(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab);
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`);
  });
}
```

`pageSize` is deliberately *not* deleted — rows-per-page is a display preference that should persist across tabs. This matches `/admin/rbac` in spirit (which resets everything by rebuilding the URL from scratch at `rbac-tabs.tsx:23`) while keeping the one param a user explicitly chose.

**Pagination placement** — directly below the closing `</div>` of the table wrapper (`bookings-tabs-client.tsx:209`), inside the outer `space-y-6` container. Same position as venues (`admin/venues/page.tsx:100`).

```tsx
<BookingsPaginationClient
  page={page}
  pageSize={pageSize}
  totalPages={totalPages}
  total={total}
/>
```

There is one table shared by all three tabs (the tabs swap the data, not the markup), so one pagination control below it serves whichever tab is active. This is per-tab pagination in effect: each tab's page state lives in the same `?page` param, and switching tabs resets it.

## Data flow

```
[User clicks "next page" chevron]
  └─ BookingsPagination onPageChange           bookings-pagination.tsx
       └─ handlePageChange → updateParams      bookings-pagination-client.tsx
            └─ router.push(?tab=today&page=2&pageSize=10)
                 └─ CashierBookingsPage re-renders (server)   page.tsx
                      ├─ parse/clamp page, pageSize
                      ├─ fetchTabRows(tab)  → sweep + query + post-filter
                      ├─ total = allRows.length
                      ├─ safePage = min(page, totalPages)
                      └─ rows = allRows.slice(start, start + pageSize)
                           └─ BookingsTabsClient renders 10 rows
                                └─ BookingsPaginationClient shows "Page 2 of N"
```

## Error handling

1. **`?page=abc`** → `parseInt` yields `NaN`, `Math.max(1, NaN)` yields `NaN`. This is the venues formula's existing behavior, reproduced. `safePage = Math.min(NaN, totalPages)` is `NaN`, and `slice(NaN, NaN)` returns `[]` — an empty table, not a crash. Acceptable and consistent with `/admin/venues` today.
2. **`?page=999` on a 2-page tab** → `safePage` clamps to 2. Table shows the last page; next/last are disabled.
3. **`?pageSize=1000`** → clamped to 100 by the `Math.min`.
4. **Empty tab (0 rows)** → `total = 0`, `totalPages = 1`, summary reads "Showing 0 to 0 of 0 results", all chevrons disabled, the existing `colSpan={12}` "No bookings found." row still renders (`bookings-tabs-client.tsx:198-203`).
5. **Row disappears between renders** (a sweep flips a booking to `NO_SHOW`, or a check-in changes a filter result) → next render recomputes `total` and re-clamps `safePage`. No stale-page crash.
6. **Refresh button** (`handleRefresh`, `bookings-tabs-client.tsx:114`) → calls `router.refresh()`, which preserves the URL and therefore the current page. Correct behavior: the cashier stays where they were.

## Known limitations (carried forward, not fixed here)

Both were flagged during design and consciously left out of scope.

1. **200-row fetch cap.** `fetchTabRows` requests `pageSize: 200` from `getCashierBookingsAction`. A tab with more than 200 matching bookings silently truncates, and pagination will page through the first 200 only. Today's data volume is far below this; the fix is real server-side pagination, which requires pushing the Online and Upcoming filters into the Prisma `where` clause.
2. **`getCashierBookingsPage` double-slice.** `services/booking-service.ts:264-277` applies `skip`/`take` in the query, then slices the filtered result *again* by the same page window. This is latent today because the page always requests `page: 1`, so both windows start at 0. It stays latent after this change, because this spec still requests `page: 1, pageSize: 200` from the action and paginates above it. Any future move to true server-side pagination must fix this first.

## Testing

### Playwright — new spec `tests/cashier-bookings-pagination.spec.ts`

**Test environment facts** (verified against this worktree):

- Database: container `booking_website-mariadb-1`, port 3310, database `court_booking` — this is what `.env`'s `DATABASE_URL` points at. Note `cashier-bookings-list.spec.ts` uses a different container name; do not copy it.
- `booking` rows link to a customer via `profileId` (int, NOT NULL). There is no `userId` column on `booking`.
- The Online tab's `customerEmail !== null` filter resolves through `profile.userId → user.email`, so a booking is "online" only when its profile has a linked user. Profile ids 3, 4, 7 have one; 5, 6 (walk-ins) do not.
- Courts 1, 2, 3 exist.
- The page has no date parameter — `fetchTabRows` always reads today in PHT. Tests cannot force a specific dataset by URL.

**Assertion style: invariants, not fixed counts.** Today's tab already holds 24 pre-existing bookings, and the sweep mutates statuses on every render, so hard-coded totals would be brittle. Each test parses the summary line `Showing (\d+) to (\d+) of (\d+) results` and asserts relationships that must hold for any dataset:

1. **Default page size** — navigate to `/cashier/bookings?tab=today`; parse the summary; assert `start === 1`, `end - start + 1 === visible row count`, and row count `=== min(10, total)`.
2. **Next page** — click next; assert URL gains `page=2`, `start === 11`, and row count `=== min(10, total - 10)`.
3. **Last page** — click last; assert `end === total` and row count `=== total - start + 1`.
4. **Prev / first** — from the last page, the first-page chevron returns to `start === 1`.
5. **Boundary disabling** — on page 1, "Go to first page" and "Go to previous page" are disabled; on the last page, "Go to next page" and "Go to last page" are disabled.
6. **Page size change resets to page 1** — from `page=3`, choose 25 rows per page; assert URL has `pageSize=25` and `page=1`, and row count `=== min(25, total)`.
7. **Tab switch resets page** — from `?tab=today&page=3`, click the Online tab; assert the URL has no `page` param and `start` is 1 (or the summary reads 0 of 0 when the tab is empty).
8. **pageSize persists across tabs** — set 25, switch tabs, assert `pageSize=25` survives in the URL.
9. **Summary is always arithmetically consistent** — on each of the three tabs, assert that either `total === 0 && start === 0 && end === 0`, or `end - start + 1 === visible row count`. This is what proves the empty-state guard on `startItem`; the Online tab cannot be forced empty by URL, so this invariant covers the zero case wherever it occurs.
10. **Out-of-range page clamps** — navigate to `?tab=today&page=99`; assert the last page renders (`end === total`) rather than an empty table.

Seed enough rows to guarantee at least 3 pages at `pageSize=10` on the Today's tab, following the insert pattern in `cashier-sweep-completion.spec.ts:22-31` (note the corrected container name and `profileId` column), and delete them in `afterAll`.

### Regression — `cashier-sweep-completion.spec.ts` must be updated

This is a confirmed break, not a hypothetical one. `tests/cashier-sweep-completion.spec.ts:58` navigates to `/cashier/bookings?tab=today` and asserts on two seeded rows at the 08:00–09:00 slot. The worktree database currently holds 24 bookings for today, 11 of them starting at or before 08:00, and the table sorts by `startTime asc, createdAt desc` (`data/booking-dto.ts:391`). Once the default page size becomes 10, those two rows fall on the page-1/page-2 boundary and the spec fails or flakes depending on seed order.

Fix: change that navigation to `/cashier/bookings?tab=today&pageSize=100`. This keeps the spec asserting what it means to assert (sweep status transitions) without coupling it to pagination. Do not lower this feature's default page size to accommodate it.

`tests/cashier-bookings-list.spec.ts` is **not** affected: it targets `/cashier/booking-list`, a route that does not exist in this worktree (`app/(protected)/cashier/` contains only `bookings/`, `pos/`, `reports/`). It is already dead against this branch and is out of scope here.

## Files touched

| File | Change |
|---|---|
| `app/(protected)/cashier/bookings/_components/bookings-pagination.tsx` | new — copy of `venues-pagination.tsx`, renamed, empty-state guard |
| `app/(protected)/cashier/bookings/_components/bookings-pagination-client.tsx` | new — copy of `venues-pagination-client.tsx`, renamed |
| `app/(protected)/cashier/bookings/page.tsx` | searchParams, clamp, slice, 4 new props, `DEFAULT_PAGE_SIZE` 20 → 10 |
| `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx` | 4 new props, `params.delete('page')` in `switchTab`, render pagination |
| `tests/cashier-bookings-pagination.spec.ts` | new |
| `tests/cashier-sweep-completion.spec.ts:58` | add `&pageSize=100` to the navigation (see Regression) |

## Rollout

Single commit on `21-cashier-pagination`. No migration, no schema change, no server action signature change. Purely additive to the URL contract — an existing `/cashier/bookings?tab=today` link keeps working and lands on page 1.

## Open questions

None.

## Reference: files inspected

- `app/(protected)/admin/venues/page.tsx:16-45,100-105` — mirrored URL contract and parse/clamp
- `app/(protected)/admin/venues/_components/venues-pagination.tsx:1-119` — mirrored presentation
- `app/(protected)/admin/venues/_components/venues-pagination-client.tsx:1-52` — mirrored URL writer
- `app/(protected)/admin/_components/pagination/data-table-pagination.tsx:79` — precedent for the empty-state `startItem` guard
- `app/(protected)/admin/rbac/_components/rbac-tabs.tsx:21-25` — precedent for resetting params on tab switch
- `app/(protected)/cashier/bookings/page.tsx:1-89` — page being changed
- `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:99-212` — tabs client being changed
- `actions/cashier-booking-actions.ts:388-407` — `getCashierBookingsAction` (unchanged)
- `services/booking-service.ts:237-294` — `getCashierBookingsPage`, incl. the double-slice at 264-277
- `data/booking-dto.ts:363-423` — `findCashierBookingsForDate` / `countCashierBookingsForDate` (unchanged)

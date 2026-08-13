# Cashier Bookings Tab Pagination Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `/admin/venues`-style pagination to each of the three tabs on `/cashier/bookings`.

**Architecture:** Copy the two venues pagination components into the cashier feature folder, extend the page's `searchParams` with `page`/`pageSize`, and slice the tab's rows in the server component *after* the existing post-query filters run. The tabs client gains four props, renders the control below the shared table, and clears `page` on tab switch.

**Tech Stack:** Next.js 16.2.10 (App Router, React 19.2.4 server components), TypeScript, Tailwind v4, shadcn/base-ui components, Playwright 1.61 for tests, Prisma 7.8 + MariaDB 10.6.

**Spec:** `docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md`

## Global Constraints

- **This is not the Next.js you know.** Read the relevant guide in `node_modules/next/dist/docs/` before writing code. `searchParams` is a `Promise` and must be awaited.
- **Project root:** `D:\Github\booking-website\.claude\worktrees\21-cashier-pagination`. All git/npm/npx commands run from here.
- **Shell:** Windows PowerShell 5.1. `&&` is not a valid PowerShell operator — use `;` or separate commands. Git Bash is available if a POSIX one-liner is needed.
- **No unit test runner exists.** `package.json` has no `test` script and no vitest/jest dependency. Playwright is the only harness. Every TDD cycle in this plan is a Playwright cycle. Do not add a unit test runner — it is out of scope.
- **Dev server:** `npm run dev`. Playwright's `baseURL` is `http://localhost:3002` unless `PORT` or `E2E_BASE_URL` is set (`playwright.config.ts:3-4`). The dev server must be running before any Playwright command in this plan.
- **Test database:** container `booking_website-mariadb-1`, host port 3310, database `court_booking`, root password `Default123`. This is what `.env`'s `DATABASE_URL` points at. `tests/cashier-bookings-list.spec.ts` names a *different* container — do not copy that name.
- **Booking schema facts:** `booking.profileId` (int, NOT NULL) is the customer FK. There is no `booking.userId`. `booking.id` is a `varchar(191)` primary key you supply. `idempotencyKey` is unique and NOT NULL.
- **Page size options are `[10, 25, 50]`** and the default page size is `10`, matching `/admin/venues`.
- **Naming:** components use PascalCase and files kebab-case, per the existing `_components/` folders.
- **Commit style:** conventional commits (`feat:`, `test:`, `fix:`), ending with the `Co-Authored-By: Claude <noreply@anthropic.com>` trailer.

---

## File Structure

| File | Responsibility |
|---|---|
| `app/(protected)/cashier/bookings/_components/bookings-pagination.tsx` | **Create.** Presentational only. Renders the summary line, the rows-per-page `Select`, and the four chevron buttons. Knows nothing about URLs or routing — it calls the two callbacks it is given. |
| `app/(protected)/cashier/bookings/_components/bookings-pagination-client.tsx` | **Create.** URL writer. Translates page/pageSize changes into `router.push` calls that preserve every other query param (including `tab`). The only file that touches `next/navigation`. |
| `app/(protected)/cashier/bookings/page.tsx` | **Modify.** Parses and clamps `page`/`pageSize`, computes `total`/`totalPages`/`safePage`, slices the filtered rows, passes four new props down. |
| `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx` | **Modify.** Accepts the four new props, renders `BookingsPaginationClient` under the table, and deletes `page` when switching tabs. |
| `tests/cashier-bookings-pagination.spec.ts` | **Create.** Playwright coverage for the whole feature. |
| `tests/cashier-sweep-completion.spec.ts` | **Modify.** One-line fix so an existing spec survives the new default page size. |

The two-file split (presentation / URL writing) is not decoration — it is exactly how `/admin/venues` is structured, and it is what makes the presentational component readable without knowing anything about Next.js routing.

---

## Task 1: Fix the existing sweep spec for the new page size

Do this **first**, before any behavior changes. It is currently a passing test that this feature will break; fixing it first means every later task can run it as a regression check and see green.

**Files:**
- Modify: `tests/cashier-sweep-completion.spec.ts:58`

**Interfaces:**
- Consumes: nothing.
- Produces: nothing. This is an isolated test-only fix.

**Why:** That spec seeds two bookings at the 08:00–09:00 slot and asserts on them at `/cashier/bookings?tab=today`. The database currently holds 24 bookings for today, 11 of them starting at or before 08:00, and rows sort by `startTime asc, createdAt desc` (`data/booking-dto.ts:391`). With a default page size of 10, the seeded rows land on the page-1/page-2 boundary. Pinning `pageSize=100` keeps the spec testing sweep transitions rather than pagination.

- [ ] **Step 1: Confirm the spec passes today**

Start the dev server in a separate terminal if it is not already running:

```bash
npm run dev
```

Then:

```bash
npx playwright test tests/cashier-sweep-completion.spec.ts
```

Expected: PASS (1 passed). If it already fails, stop and report — that is a pre-existing failure unrelated to this plan, and this plan's premise needs re-checking.

- [ ] **Step 2: Pin the page size in the navigation**

In `tests/cashier-sweep-completion.spec.ts`, change line 58 from:

```typescript
    await page.goto('/cashier/bookings?tab=today');
```

to:

```typescript
    // pageSize=100 pins all of today's rows onto one page. Without it, the
    // default page size of 10 pushes these 08:00 seeds past the page-1
    // boundary once /cashier/bookings paginates.
    await page.goto('/cashier/bookings?tab=today&pageSize=100');
```

- [ ] **Step 3: Re-run to confirm it still passes**

```bash
npx playwright test tests/cashier-sweep-completion.spec.ts
```

Expected: PASS. The extra param is inert until Task 4 lands, so this is a no-op today and a guard afterward.

- [ ] **Step 4: Commit**

```bash
git add tests/cashier-sweep-completion.spec.ts
git commit -m "test(cashier-sweep): pin pageSize=100 ahead of bookings pagination

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 2: Presentational pagination component

**Files:**
- Create: `app/(protected)/cashier/bookings/_components/bookings-pagination.tsx`
- Reference (read, do not modify): `app/(protected)/admin/venues/_components/venues-pagination.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `BookingsPagination`, a named export taking exactly:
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
  Task 3 imports this component and supplies both callbacks.

This task has no test cycle of its own — the component is not reachable from any route until Task 4 wires it in, so a Playwright test written now could only fail for the trivial reason that nothing renders it. Task 5 is where this component's behavior gets tested. Keep the task boundary anyway: it is a self-contained, reviewable unit.

- [ ] **Step 1: Create the component**

Create `app/(protected)/cashier/bookings/_components/bookings-pagination.tsx`:

```tsx
'use client';

import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface BookingsPaginationProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50];

export function BookingsPagination({
  page,
  pageSize,
  totalPages,
  total,
  onPageChange,
  onPageSizeChange,
}: BookingsPaginationProps) {
  // Guard the empty case: the venues copy renders "Showing 1 to 0 of 0"
  // when a table is empty. The cashier tabs hit zero rows routinely, so
  // follow DataTablePagination (data-table-pagination.tsx:79) instead.
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <div className="flex items-center justify-between px-2">
      <div className="flex items-center gap-4">
        <div className="text-sm text-muted-foreground">
          Showing{' '}
          <span className="font-medium text-foreground">{startItem}</span> to{' '}
          <span className="font-medium text-foreground">{endItem}</span> of{' '}
          <span className="font-medium text-foreground">{total}</span> results
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Rows per page</span>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => onPageSizeChange(Number(v))}
          >
            <SelectTrigger className="h-8 w-17.5" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((size) => {
                return (
                  <SelectItem key={size} value={String(size)}>
                    {size}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          aria-label="Go to first page"
        >
          <ChevronsLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Go to previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="flex items-center gap-1 px-2 text-sm">
          Page <span className="font-medium">{page}</span> of{' '}
          <span className="font-medium">{totalPages || 1}</span>
        </span>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Go to next page"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          aria-label="Go to last page"
        >
          <ChevronsRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

The four `aria-label` values are load-bearing: Task 5's tests locate every button by them. Do not reword them.

- [ ] **Step 2: Verify it compiles**

```bash
npx tsc --noEmit
```

Expected: no errors mentioning `bookings-pagination.tsx`. Pre-existing errors elsewhere in the repo are not this task's problem — check the filename in each error before reacting.

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/cashier/bookings/_components/bookings-pagination.tsx"
git commit -m "feat(cashier-bookings): add presentational pagination component

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 3: URL-writing pagination client

**Files:**
- Create: `app/(protected)/cashier/bookings/_components/bookings-pagination-client.tsx`
- Reference (read, do not modify): `app/(protected)/admin/venues/_components/venues-pagination-client.tsx`

**Interfaces:**
- Consumes: `BookingsPagination` from Task 2, with the props listed there.
- Produces: `BookingsPaginationClient`, a named export taking exactly:
  ```ts
  interface BookingsPaginationClientProps {
    page: number;
    pageSize: number;
    totalPages: number;
    total: number;
  }
  ```
  Task 4 renders this. Note it takes no callbacks — it supplies its own.

- [ ] **Step 1: Create the component**

Create `app/(protected)/cashier/bookings/_components/bookings-pagination-client.tsx`:

```tsx
'use client';

import { useRouter, usePathname } from 'next/navigation';
import { BookingsPagination } from './bookings-pagination';

interface BookingsPaginationClientProps {
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
}

export function BookingsPaginationClient({
  page,
  pageSize,
  totalPages,
  total,
}: BookingsPaginationClientProps) {
  const router = useRouter();
  const pathname = usePathname();

  // Reading from window.location.search rather than useSearchParams is what
  // makes ?tab= survive every page change for free — we mutate the live query
  // string instead of rebuilding it.
  const updateParams = (updates: Record<string, string | undefined>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined && value !== '') {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    router.push(`${pathname}?${params.toString()}`);
  };

  const handlePageChange = (newPage: number) => {
    updateParams({ page: String(newPage) });
  };

  const handlePageSizeChange = (newPageSize: number) => {
    // Changing rows-per-page always returns to page 1 — the old page number
    // means something different under a new window size.
    updateParams({ pageSize: String(newPageSize), page: '1' });
  };

  return (
    <BookingsPagination
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      total={total}
      onPageChange={handlePageChange}
      onPageSizeChange={handlePageSizeChange}
    />
  );
}
```

- [ ] **Step 2: Verify it compiles**

```bash
npx tsc --noEmit
```

Expected: no errors mentioning `bookings-pagination-client.tsx`.

- [ ] **Step 3: Commit**

```bash
git add "app/(protected)/cashier/bookings/_components/bookings-pagination-client.tsx"
git commit -m "feat(cashier-bookings): add pagination URL-writer client

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 4: Wire pagination into the page and tabs client

This is the task that changes user-visible behavior. Both files change together because neither half compiles without the other — `page.tsx` passes four props that `bookings-tabs-client.tsx` must accept.

**Files:**
- Modify: `app/(protected)/cashier/bookings/page.tsx:7,68-89`
- Modify: `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx:99-105,122-129,209`

**Interfaces:**
- Consumes: `BookingsPaginationClient` from Task 3.
- Produces: the `/cashier/bookings` URL contract that Task 5 tests — `?tab=<online|upcoming|today>&page=<int>&pageSize=<10|25|50>`.

- [ ] **Step 1: Write the failing test**

Create `tests/cashier-bookings-pagination.spec.ts` with a single first case. The full suite arrives in Task 5; this one test is the red light for Task 4.

```typescript
import { test, expect } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

test.describe('Cashier bookings pagination', () => {
  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('today tab renders a pagination control with a results summary', async ({
    page,
  }) => {
    await page.goto('/cashier/bookings?tab=today');

    await expect(
      page.locator('text=/Showing \\d+ to \\d+ of \\d+ results/')
    ).toBeVisible();
    await expect(
      page.locator('button[aria-label="Go to next page"]')
    ).toBeVisible();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Ensure `npm run dev` is running, then:

```bash
npx playwright test tests/cashier-bookings-pagination.spec.ts
```

Expected: FAIL. The summary text and the next-page button do not exist on the page yet, so both `toBeVisible()` assertions time out.

- [ ] **Step 3: Update the page's search params and slicing**

In `app/(protected)/cashier/bookings/page.tsx`, change the default page size constant on line 7 from `20` to `10`:

```typescript
const DEFAULT_PAGE_SIZE = 10;
```

Replace the `PageProps` interface (lines 68-72) with:

```typescript
interface PageProps {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    pageSize?: string;
  }>;
}
```

Replace the page component (lines 74-89) with:

```tsx
export default async function CashierBookingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawTab = params.tab ?? 'today';
  const tab: Tab = VALID_TABS.includes(rawTab as Tab)
    ? (rawTab as Tab)
    : 'today';

  // Same clamp formula as /admin/venues (admin/venues/page.tsx:32-36).
  // The outer Math.max makes DEFAULT_PAGE_SIZE a floor, so ?pageSize=5
  // clamps up to 10 — unreachable via the UI, kept for fidelity.
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );

  const allRows = await fetchTabRows(tab);

  // Pagination happens here, not in the query, because two of the three tabs
  // filter after the query returns: 'online' drops rows without a customer
  // email (fetchTabRows above), and 'upcoming' drops rows whose startAt has
  // passed (services/booking-service.ts:264-277). Slicing before those
  // filters would report a wrong total and render short pages.
  const total = allRows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // Clamp a stale or hand-typed ?page= down to the last real page so the
  // table never renders empty next to a live "next" button.
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = allRows.slice(start, start + pageSize);

  return (
    <BookingsTabsClient
      defaultTab={tab}
      rows={rows}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
    />
  );
}
```

`fetchTabRows` is unchanged. Leave it exactly as it is.

- [ ] **Step 4: Update the tabs client**

In `app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx`, add the import alongside the other `_components` imports near line 28:

```typescript
import { BookingsPaginationClient } from './bookings-pagination-client';
```

Replace the component signature (lines 99-105) with:

```tsx
export function BookingsTabsClient({
  defaultTab,
  rows,
  page,
  pageSize,
  total,
  totalPages,
}: {
  defaultTab: Tab;
  rows: CashierBookingRowDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}) {
```

Replace `switchTab` (lines 122-129) with:

```tsx
  function switchTab(tab: Tab) {
    setActiveTab(tab);
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      // Drop the page number — page 3 of one tab is meaningless on another.
      // pageSize is deliberately kept: rows-per-page is a display preference
      // the user chose, and it should survive a tab switch.
      params.delete('page');
      router.push(`${pathname}?${params.toString()}`);
    });
  }
```

Then add the pagination control immediately after the table's closing `</div>` (line 209), still inside the outer `space-y-6` wrapper — the same position venues uses:

```tsx
      </div>

      <BookingsPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

```bash
npx playwright test tests/cashier-bookings-pagination.spec.ts
```

Expected: PASS (1 passed).

- [ ] **Step 6: Run the regression check**

```bash
npx playwright test tests/cashier-sweep-completion.spec.ts
```

Expected: PASS. This proves Task 1's `pageSize=100` pin did its job now that pagination is live.

- [ ] **Step 7: Verify types and lint**

```bash
npx tsc --noEmit
npm run lint
```

Expected: no new errors in the four touched files.

- [ ] **Step 8: Commit**

```bash
git add "app/(protected)/cashier/bookings/page.tsx" "app/(protected)/cashier/bookings/_components/bookings-tabs-client.tsx" tests/cashier-bookings-pagination.spec.ts
git commit -m "feat(cashier-bookings): paginate each tab with venues-style control

Slices rows after the online/upcoming post-query filters so totals stay
honest. Tab switch resets page; pageSize persists.

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 5: Full Playwright coverage

**Files:**
- Modify: `tests/cashier-bookings-pagination.spec.ts` (replace the single case from Task 4 with the full suite)

**Interfaces:**
- Consumes: the URL contract from Task 4 and the `aria-label` values from Task 2.
- Produces: nothing consumed by later tasks.

**Why invariants instead of fixed numbers:** today's tab already holds 24 pre-existing bookings, and `sweepExpiredBookingsToNoShow` mutates statuses on every render, so hard-coded totals rot immediately. Each test parses the summary line and asserts relationships that hold for any dataset. The page has no date parameter — `fetchTabRows` always reads today in PHT — so tests cannot force a specific dataset by URL.

- [ ] **Step 1: Write the full failing suite**

Replace the entire contents of `tests/cashier-bookings-pagination.spec.ts`:

```typescript
import { test, expect, type Page } from '@playwright/test';
import { signInAsCashier } from './helpers/auth';

const CONTAINER = 'booking_website-mariadb-1';
const MYSQL = `mysql -uroot -pDefault123 court_booking -e`;

/** Today's date in PHT (UTC+8) as YYYY-MM-DD. */
function phtToday(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().split('T')[0];
}

/**
 * Seed 30 bookings for today so the Today's tab is guaranteed at least
 * 3 pages at pageSize=10 regardless of what else is in the database.
 *
 * profileId 5 is a walk-in profile (no linked user), so these rows carry
 * no customer email and stay out of the Online tab — seeding here cannot
 * skew the Online tab's counts.
 *
 * Times cycle through 06:00-07:00 .. 09:00-10:00 across courts 1-3.
 * Overlaps are fine: direct SQL bypasses the booking action's slot check,
 * and pagination does not care about slot validity.
 */
async function seedPaginationBookings() {
  const { execSync } = await import('node:child_process');
  const date = phtToday();

  const values = Array.from({ length: 30 }, (_, i) => {
    const hour = 6 + (i % 4);
    const courtId = (i % 3) + 1;
    const start = String(hour).padStart(2, '0') + ':00:00';
    const end = String(hour + 1).padStart(2, '0') + ':00:00';
    return `('page-seed-${i}', 'TEST-PAGE-${i}', 'page-seed-idemp-${i}', ${courtId}, '${date}', '${start}', '${end}', 1, 600.00, 0.00, 600.00, 'CONFIRMED', NULL, NOW(), 5)`;
  }).join(',');

  execSync(
    `docker exec -i ${CONTAINER} ${MYSQL} "INSERT INTO booking (id, referenceNumber, idempotencyKey, courtId, date, startTime, endTime, duration, subtotal, convenienceFee, total, status, checkedInAt, createdAt, profileId) VALUES ${values} ON DUPLICATE KEY UPDATE status=status;"`,
    { stdio: 'ignore' }
  );
}

async function cleanupPaginationBookings() {
  const { execSync } = await import('node:child_process');
  execSync(
    `docker exec -i ${CONTAINER} ${MYSQL} "DELETE FROM booking WHERE referenceNumber LIKE 'TEST-PAGE-%';"`,
    { stdio: 'ignore' }
  );
}

/** Parse the "Showing X to Y of Z results" summary into numbers. */
async function readSummary(
  page: Page
): Promise<{ start: number; end: number; total: number }> {
  const text = await page
    .locator('text=/Showing \\d+ to \\d+ of \\d+ results/')
    .first()
    .textContent();
  const match = text?.match(/Showing\s+(\d+)\s+to\s+(\d+)\s+of\s+(\d+)\s+results/);
  if (!match) throw new Error(`Could not parse pagination summary: ${text}`);
  return {
    start: Number(match[1]),
    end: Number(match[2]),
    total: Number(match[3]),
  };
}

/** Count rendered data rows, excluding the "No bookings found." empty row. */
async function countDataRows(page: Page): Promise<number> {
  const rows = page.locator('tbody tr');
  const n = await rows.count();
  if (n === 1) {
    const text = await rows.first().textContent();
    if (text?.includes('No bookings found')) return 0;
  }
  return n;
}

test.describe('Cashier bookings pagination', () => {
  test.beforeAll(async () => {
    await seedPaginationBookings();
  });

  test.afterAll(async () => {
    await cleanupPaginationBookings();
  });

  test.beforeEach(async ({ page }) => {
    await signInAsCashier(page);
  });

  test('defaults to 10 rows on the first page', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');

    const { start, end, total } = await readSummary(page);
    expect(start).toBe(1);
    expect(total).toBeGreaterThan(20); // seeded 30, so at least 3 pages

    const rowCount = await countDataRows(page);
    expect(rowCount).toBe(Math.min(10, total));
    expect(end - start + 1).toBe(rowCount);
  });

  test('next page advances the window by one page size', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');
    const { total } = await readSummary(page);

    await page.locator('button[aria-label="Go to next page"]').click();
    await page.waitForURL(/page=2/);

    const after = await readSummary(page);
    expect(after.start).toBe(11);
    expect(after.total).toBe(total);
    expect(await countDataRows(page)).toBe(Math.min(10, total - 10));
  });

  test('last page ends exactly on the total', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');

    await page.locator('button[aria-label="Go to last page"]').click();
    await page.waitForURL(/page=\d+/);

    const { start, end, total } = await readSummary(page);
    expect(end).toBe(total);
    expect(await countDataRows(page)).toBe(total - start + 1);
  });

  test('first-page chevron returns to the start', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=3');

    await page.locator('button[aria-label="Go to first page"]').click();
    await page.waitForURL(/page=1/);

    const { start } = await readSummary(page);
    expect(start).toBe(1);
  });

  test('boundary buttons are disabled at each end', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today');
    await expect(
      page.locator('button[aria-label="Go to first page"]')
    ).toBeDisabled();
    await expect(
      page.locator('button[aria-label="Go to previous page"]')
    ).toBeDisabled();

    await page.locator('button[aria-label="Go to last page"]').click();
    await page.waitForURL(/page=\d+/);

    await expect(
      page.locator('button[aria-label="Go to next page"]')
    ).toBeDisabled();
    await expect(
      page.locator('button[aria-label="Go to last page"]')
    ).toBeDisabled();
  });

  test('changing rows per page resets to page 1', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=3');

    await page.locator('button[aria-label="Rows per page"]').click();
    await page.waitForSelector('[role="listbox"]', { state: 'visible' });
    await page.locator('[role="option"]:visible').filter({ hasText: '25' }).click();

    await page.waitForURL(/pageSize=25/);
    await expect(page).toHaveURL(/page=1/);

    const { total } = await readSummary(page);
    expect(await countDataRows(page)).toBe(Math.min(25, total));
  });

  test('switching tabs clears the page number', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=3');

    await page.getByRole('tab', { name: 'Online' }).click();
    await page.waitForURL((url) => url.searchParams.get('tab') === 'online');

    expect(new URL(page.url()).searchParams.get('page')).toBeNull();

    const { start, total } = await readSummary(page);
    expect(start).toBe(total === 0 ? 0 : 1);
  });

  test('rows per page survives a tab switch', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&pageSize=25');

    await page.getByRole('tab', { name: 'Upcoming' }).click();
    await page.waitForURL((url) => url.searchParams.get('tab') === 'upcoming');

    await expect(page).toHaveURL(/pageSize=25/);
  });

  test('summary arithmetic holds on every tab, including empty ones', async ({
    page,
  }) => {
    for (const tab of ['today', 'upcoming', 'online']) {
      await page.goto(`/cashier/bookings?tab=${tab}`);

      const { start, end, total } = await readSummary(page);
      const rowCount = await countDataRows(page);

      if (total === 0) {
        // This is the empty-state guard: an unguarded startItem would
        // render "Showing 1 to 0 of 0 results" here.
        expect(start).toBe(0);
        expect(end).toBe(0);
        expect(rowCount).toBe(0);
      } else {
        expect(end - start + 1).toBe(rowCount);
      }
    }
  });

  test('out-of-range page clamps to the last page', async ({ page }) => {
    await page.goto('/cashier/bookings?tab=today&page=99');

    const { end, total } = await readSummary(page);
    expect(end).toBe(total);
    expect(await countDataRows(page)).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the suite**

```bash
npx playwright test tests/cashier-bookings-pagination.spec.ts
```

Expected: all 10 tests PASS, because Task 4 already implemented the behavior. This suite is characterization coverage, not a red-green cycle — the red-green cycle for the feature was Task 4's single test.

If any test fails, the failure is real. Do not weaken the assertion to make it pass. Diagnose against the spec's Error handling section, which enumerates the intended behavior for each edge case, and fix the implementation.

- [ ] **Step 3: Run the full cashier suite for regressions**

```bash
npx playwright test tests/cashier-sweep-completion.spec.ts tests/cashier-bookings-pagination.spec.ts tests/cashier-booking.spec.ts tests/cashier-pos-hour-display.spec.ts
```

Expected: PASS. Note `tests/cashier-bookings-list.spec.ts` is deliberately excluded — it targets `/cashier/booking-list`, a route that does not exist in this worktree, and is already dead against this branch.

- [ ] **Step 4: Confirm the seeded rows are cleaned up**

```bash
docker exec -i booking_website-mariadb-1 mysql -uroot -pDefault123 court_booking -e "SELECT COUNT(*) AS leftover FROM booking WHERE referenceNumber LIKE 'TEST-PAGE-%';"
```

Expected: `leftover` is `0`. If it is not, `afterAll` did not run (usually because the suite was interrupted); run the `DELETE` from `cleanupPaginationBookings` by hand.

- [ ] **Step 5: Commit**

```bash
git add tests/cashier-bookings-pagination.spec.ts
git commit -m "test(cashier-bookings): cover tab pagination with invariant assertions

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Task 6: Manual verification and documentation

**Files:**
- Modify: `docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md` (only if implementation diverged from the spec)

**Interfaces:**
- Consumes: the finished feature.
- Produces: nothing.

- [ ] **Step 1: Walk the feature in a browser**

With `npm run dev` running, open `http://localhost:3002/cashier/bookings`, sign in as `cashier@example.com` / `Cashier123!`, and confirm by eye:

1. The control sits below the table on all three tabs.
2. The summary line, "Page X of Y", and the four chevrons render at the venues' visual weight.
3. Clicking through pages keeps `?tab=` in the URL.
4. Switching tabs while on page 3 lands on page 1 of the new tab.
5. Setting 25 rows per page and then switching tabs keeps 25.
6. The Refresh button preserves the current page.

- [ ] **Step 2: Reconcile the spec with what was built**

Re-read the spec's Design section against the four changed files. If anything diverged — a different prop name, a different placement, an extra guard — update the spec so it describes what actually exists. If nothing diverged, skip to Step 3 with no edit.

- [ ] **Step 3: Commit any spec correction**

Only if Step 2 produced an edit:

```bash
git add docs/superpowers/specs/2026-08-14-cashier-bookings-tab-pagination-design.md
git commit -m "docs: reconcile pagination spec with implementation

Co-Authored-By: Claude <noreply@anthropic.com>"
```

---

## Out of Scope

Recorded so a future reader knows these were decided, not missed. Both are documented in the spec's Known limitations section.

1. **The 200-row fetch cap.** `fetchTabRows` requests `pageSize: 200`. A tab with more than 200 matching bookings truncates. Fixing it requires pushing the Online and Upcoming filters into the Prisma `where` clause.
2. **The `getCashierBookingsPage` double-slice** (`services/booking-service.ts:264-277`). Latent today because the page always requests `page: 1`, and still latent after this change for the same reason. It must be fixed before any move to true server-side pagination.

Neither blocks this work. Neither should be attempted inside it.

---

## Self-Review

**Spec coverage:**

| Spec section | Task |
|---|---|
| `bookings-pagination.tsx` incl. empty-state guard | Task 2 |
| `bookings-pagination-client.tsx` | Task 3 |
| `page.tsx` searchParams, clamp, slice, `safePage` | Task 4 Step 3 |
| `DEFAULT_PAGE_SIZE` 20 → 10 | Task 4 Step 3 |
| `bookings-tabs-client.tsx` props, `delete('page')`, placement | Task 4 Step 4 |
| Error handling cases 1-6 | Task 5 tests 5, 9, 10 + Task 6 Step 1 items 3-6 |
| Playwright tests 1-10 | Task 5 Step 1 |
| Regression fix to sweep spec | Task 1 |
| Known limitations left unfixed | Out of Scope |

No gaps.

**Placeholder scan:** No TBDs, no "handle edge cases", no "similar to Task N". Every code step carries the literal code.

**Type consistency:** `BookingsPaginationProps` (Task 2) is consumed by `BookingsPaginationClient` (Task 3), which passes exactly `page`, `pageSize`, `totalPages`, `total`, `onPageChange`, `onPageSizeChange`. Task 4 renders `BookingsPaginationClient` with the four non-callback props, and `BookingsTabsClient`'s prop type lists the same four names with the same types that `page.tsx` supplies (`safePage` is passed as `page`, both `number`). `phtToday`, `readSummary`, `countDataRows`, `seedPaginationBookings`, `cleanupPaginationBookings` are each defined once in Task 5 and used only there.

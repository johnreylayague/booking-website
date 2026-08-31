# Plan: Consolidate cashier bookings page service calls

## Context

The cashier bookings page (`app/(protected)/cashier/bookings/page.tsx`) currently makes **three separate service calls**:

1. `fetchTabRows()` — local lib that runs sweep + `getCashierBookingsPage()`
2. `getCashierFilterFacets()` — filter badge counts
3. `getOutOfRangeUpcomingCount()` — out-of-range banner (upcoming tab only)

This differs from the established pattern in `landing-service.ts`, `admin-court-service.ts`, and `admin-rbac-service.ts`, where a single service function orchestrates multiple data fetches in parallel and returns a combined result envelope.

**Goal:** Create `getCashierBookingsPageData()` that replaces all three calls, follows the existing `Promise.all` + `ActionResult` envelope pattern, and delete `tab-fetcher.ts`.

## Files to modify

| File                                                   | Change                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `services/booking-service.ts`                          | Add `sweepExpiredBookingsToNoShow` import; rename existing `CashierBookingsPageData` → `CashierBookingsListData`; add new `CashierBookingsPageData` interface; add `GetCashierBookingsPageDataResult` type; add `getCashierBookingsPageData()` function |
| `app/(protected)/cashier/bookings/page.tsx`            | Remove `fetchTabRows`, `getCashierFilterFacets`, `getOutOfRangeUpcomingCount` imports; add `getCashierBookingsPageData` import; replace three-call block with single call; update component props                                                       |
| `app/(protected)/cashier/bookings/_lib/tab-fetcher.ts` | **Delete**                                                                                                                                                                                                                                              |

---

## Step 1: `services/booking-service.ts`

### 1a. Add import (near top, alongside other server-only imports)

```ts
import { sweepExpiredBookingsToNoShow } from '@/services/cashier-sweep-service';
```

### 1b. Rename existing type (line 350)

```ts
// Before
export type CashierBookingsPageData = { items: ...; total: number; totalPages: number; };

// After
export type CashierBookingsListData = { items: ...; total: number; totalPages: number; };
```

Update the return type of `getCashierBookingsPage()` (line 356) to use `CashierBookingsListData`.

### 1c. Add new expanded types (after line 360, after `getCashierBookingsPageResult`)

```ts
export interface CashierBookingsPageData {
  items: CashierBookingRowDTO[];
  total: number;
  totalPages: number;
  facets: CashierFilterFacets;
  outOfRangeCount: number;
}

export type GetCashierBookingsPageDataResult =
  | SuccessResult<CashierBookingsPageData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;
```

### 1d. Add `getCashierBookingsPageData()` (after `getOutOfRangeUpcomingCount`, after line 567)

```ts
export async function getCashierBookingsPageData(params: {
  tab: 'upcoming' | 'all';
  date: string;
  dateFrom?: string;
  dateTo?: string;
  statuses?: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
}): Promise<GetCashierBookingsPageDataResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, data: null, message: perm.message };
  }

  try {
    // Sweep as fire-and-forget side effect.
    void sweepExpiredBookingsToNoShow();

    const isUpcoming = params.tab === 'upcoming';

    const [bookingsResult, facetsResult, outOfRangeResult] = await Promise.all([
      getCashierBookingsPage({
        date: params.date,
        dateFrom: params.dateFrom,
        statuses: params.statuses ?? [],
        channel: params.channel,
        courtIds: params.courtIds,
        page: 1,
        pageSize: 200,
        status: params.tab,
      }),
      getCashierFilterFacets({
        date: params.date,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        status: params.tab,
      }),
      isUpcoming
        ? getOutOfRangeUpcomingCount({
            today: params.date,
            dateFrom: params.dateFrom!,
            dateTo: params.dateTo!,
          })
        : Promise.resolve({
            type: ActionResult.SUCCESS,
            data: 0,
            message: 'N/A',
          } as SuccessResult<number>),
    ]);

    // Propagate error branches.
    if (bookingsResult.type !== ActionResult.SUCCESS) return bookingsResult;
    if (facetsResult.type !== ActionResult.SUCCESS) return facetsResult;
    if (isUpcoming && outOfRangeResult.type !== ActionResult.SUCCESS)
      return outOfRangeResult;

    return {
      type: ActionResult.SUCCESS,
      data: {
        items: bookingsResult.data.items,
        total: bookingsResult.data.total,
        totalPages: bookingsResult.data.totalPages,
        facets: facetsResult.data,
        outOfRangeCount: isUpcoming ? outOfRangeResult.data : 0,
      },
      message: 'Cashier bookings page data loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}
```

---

## Step 2: `app/(protected)/cashier/bookings/page.tsx`

### 2a. Update imports

**Remove:**

```ts
// line 3-5
import {
  getCashierFilterFacets,
  getOutOfRangeUpcomingCount,
} from '@/services/booking-service';
// line 19
import { fetchTabRows } from './_lib/tab-fetcher';
```

**Add:**

```ts
import { getCashierBookingsPageData } from '@/services/booking-service';
```

### 2b. Replace the three-call block (lines 91–148) with a single call

Delete everything from `const allRows = await fetchTabRows(...)` through the `getOutOfRangeUpcomingCount` block, and replace with:

```ts
  const pageDataResult = await getCashierBookingsPageData({
    tab,
    date: tab === 'upcoming' ? range.dateFrom : today,
    dateFrom: tab === 'upcoming' ? range.dateFrom : undefined,
    dateTo: tab === 'upcoming' ? range.dateTo : undefined,
    statuses: facets.statuses,
    channel: facets.channel,
    courtIds: facets.courtIds,
  });

  if (pageDataResult.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={CASHIER_LOGIN_HREF} />;
  }
  if (pageDataResult.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (pageDataResult.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={pageDataResult.message} />;
  }

  const { items: allRows, total, totalPages, facets: filterFacets, outOfRangeCount } =
    pageDataResult.data;
```

The pagination slice and component props (lines 150–164) remain unchanged — they already receive `rows`, `filterFacets`, `outOfRangeCount`, `total`, `totalPages`, `pageSize`.

---

## Step 3: Delete `tab-fetcher.ts`

Delete `app/(protected)/cashier/bookings/_lib/tab-fetcher.ts`. No other file imports `fetchTabRows`.

---

## Verification

1. **Type check:** `npx tsc --noEmit`
2. **Lint:** `npm run lint`
3. **Build:** `npm run build`
4. **Manual:** Start dev server, navigate to `/cashier/bookings` on both `today` and `upcoming` tabs, verify filter badges and out-of-range banner appear correctly

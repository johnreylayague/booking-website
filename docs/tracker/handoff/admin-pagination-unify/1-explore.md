# Phase 1: Explore — Admin Pagination Unify

## A. Locations

All pagination files found via `find app -name "*pagination*" -type f`:

```
app/(protected)/admin/courts/_components/courts-pagination-client.tsx
app/(protected)/admin/courts/_components/courts-pagination.tsx
app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx
app/(protected)/admin/bookings/_components/bookings-pagination.tsx
app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx
app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination.tsx
app/(protected)/admin/pages/_components/pages-pagination-client.tsx       <- OUT OF SCOPE
app/(protected)/admin/pages/_components/pages-pagination.tsx               <- OUT OF SCOPE
```

### Courts
| File | Role |
|---|---|
| `app/(protected)/admin/courts/page.tsx` | Server page — renders `<CourtsPaginationClient ... />` near line 85 |
| `app/(protected)/admin/courts/_components/courts-pagination.tsx` | UI — ChevronsLeft/Right, Select, "Showing X–Y of Z" |
| `app/(protected)/admin/courts/_components/courts-pagination-client.tsx` | `'use client'` — useRouter, usePathname, URL param sync |

### Bookings
| File | Role |
|---|---|
| `app/(protected)/admin/bookings/page.tsx` | Server page — renders `<BookingsPaginationClient ... />` near line 48 |
| `app/(protected)/admin/bookings/_components/bookings-pagination.tsx` | UI — byte-for-byte identical to courts-pagination.tsx |
| `app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx` | `'use client'` — identical pattern to courts |

### RBAC
| File | Role |
|---|---|
| `app/(protected)/admin/rbac/page.tsx` | Server page — passes pagination props into each tab (NO direct pagination JSX) |
| `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination.tsx` | UI — nearly identical to courts/bookings |
| `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx` | `'use client'` — identical pattern |
| `app/(protected)/admin/rbac/_components/roles-tab.tsx` | Renders `<RbacTabPaginationClient ... />` at end |
| `app/(protected)/admin/rbac/_components/permissions-tab.tsx` | Renders `<RbacTabPaginationClient ... />` at end |
| `app/(protected)/admin/rbac/_components/groups-tab.tsx` | Renders `<RbacTabPaginationClient ... />` at end |
| `app/(protected)/admin/rbac/_components/users-tab.tsx` | Renders `<RbacTabPaginationClient ... />` at end |

**Pages** (`app/(protected)/admin/pages/`) — **OUT OF SCOPE**. Files not read.

## B. shadcn Primitive API

File: `components/ui/pagination.tsx`

All **7 exports confirmed**:

| Export | Props |
|---|---|
| `Pagination` | `React.ComponentProps<"nav">` |
| `PaginationContent` | `React.ComponentProps<"ul">` |
| `PaginationEllipsis` | `React.ComponentProps<"span">` |
| `PaginationItem` | `React.ComponentProps<"li">` |
| `PaginationLink` | `isActive?: boolean` + `Pick<Button props, "size">` + `React.ComponentProps<"a">` |
| `PaginationPrevious` | extends PaginationLink props + `text?: string` |
| `PaginationNext` | extends PaginationLink props + `text?: string` |

`PaginationLink` uses `isActive?: boolean`, renders `Button` with `variant={isActive ? "outline" : "ghost"}` and `size="icon"` by default. Supports `render={<a ... />}`.

`PaginationPrevious` / `PaginationNext` default `size="default"`, contain `ChevronLeftIcon`/`ChevronRightIcon`, show text label only on `sm:block`.

## C. What to Reuse (Do NOT Recreate)

### PaginatedResult<T> and PaginationParams
- **File**: `lib/types.ts`
- **Lines**: `PaginationParams` lines 96–99, `PaginatedResult<T>` lines 101–107

```ts
export interface PaginationParams {
  page: number;
  pageSize: number;
  search?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
```

### useDebounce hook
- **File**: `lib/hooks.ts` — entire file (12 lines)
- Used by: `courts-search.tsx`, `rbac-tab-search.tsx`
- NOT used by: `bookings-search.tsx` (see Section E)

### URL param pattern
All three `*-pagination-client.tsx` files use identical `updateParams`:

```ts
const params = new URLSearchParams(window.location.search);
for (const [key, value] of Object.entries(updates)) {
  if (value !== undefined && value !== '') {
    params.set(key, value);
  } else {
    params.delete(key);
  }
}
router.push(`${pathname}?${params.toString()}`);
```

`?page` and `?pageSize` are universal. `?search` is present on courts, bookings, rbac. `?tab` is only on rbac.

### Select from components/ui/select.tsx
Both `courts-pagination.tsx` and `bookings-pagination.tsx` import:

```ts
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
```

## D. End-to-End Flow (Courts Example)

```
1. User navigates to /admin/courts?page=2&pageSize=10&search=tennis
2. app/(protected)/admin/courts/page.tsx (server component)
   a. Receives searchParams: { page: "2", pageSize: "10", search: "tennis" }
   b. Parses: page = Math.max(1, parseInt("2", 10)) = 2
              pageSize = Math.max(10, Math.min(100, parseInt("10", 10))) = 10
3. withErrorHandling(() => getCourts({ page, pageSize, search }), 'getCourts')
   returns PaginatedResult<Court> with { items, total, totalPages }
4. Server component renders: <CourtsPaginationClient page={2} pageSize={10} totalPages={totalPages} total={total} />
5. CourtsPaginationClient (client):
   a. useRouter + usePathname
   b. User clicks page 3 -> handlePageChange(3) -> updateParams({ page: "3" })
   c. router.push(`${pathname}?${params}`) -> URL becomes /admin/courts?page=3&pageSize=10&search=tennis
   d. Next.js triggers new server render with updated searchParams
```

Query functions per surface:
- Courts: `getCourts({ page, pageSize, search })` from `lib/queries/court`
- Bookings: `getAdminBookingsAction({ page, pageSize, search })` from `@/actions/admin-bookings-actions`
- RBAC roles: `getRoles({ page, pageSize, search })` from `lib/queries/rbac`
- RBAC permissions: `getPermissions({ page, pageSize, search })` from `lib/queries/rbac`
- RBAC groups: `getGroups({ page, pageSize, search })` from `lib/queries/rbac`
- RBAC users: `getUsersWithAssignments({ page, pageSize, search })` from `lib/queries/rbac`

## E. Inconsistencies to NOTE but NOT Fix

| Issue | Files | Detail |
|---|---|---|
| `bookings-search.tsx` has no `useDebounce` | `app/(protected)/admin/bookings/_components/bookings-search.tsx` | Uses raw `useEffect` + `setState` with no debounce — every keystroke pushes to URL. Courts and RBAC correctly use `useDebounce(searchValue, 500)`. |
| `totalPages` formula varies (server-side) | `lib/queries/rbac` vs courts/bookings | RBAC uses `Math.max(1, Math.ceil(total/pageSize))`, courts/bookings use `Math.ceil(total/pageSize)`. All UI files show `totalPages || 1` as fallback. |
| Minor formatting diff in rbac-tab-pagination | `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination.tsx` | Has explicit `return (` with braces in `.map()` where courts/bookings use implicit returns. |

All of the above are **OUT OF SCOPE** for this task.

## F. Assumptions

1. **Component location**: The plan reference proposes `app/(protected)/admin/_components/pagination/`. This subdirectory convention was inferred from the existing admin `_components/` colocated-components convention in `docs/workflow/05-frontend-conventions.md` — not independently verified against an existing `pagination/` subfolder (there isn't one today).

2. **`/admin/pages` pagination**: A `pages-pagination.tsx` + `pages-pagination-client.tsx` pair exists at `app/(protected)/admin/pages/_components/`. The task explicitly names only courts, bookings, and rbac (4 tabs), so pages is OUT OF SCOPE — future task.

3. **`buildPageList` helper**: The ellipsis algorithm (adjacent sibling pages + first/last + ellipsis markers) is the standard shadcn convention.

4. **`siblingCount` default = 1**: Matches typical shadcn examples. Caller can override via prop.

5. **Status text wording**: "Showing X–Y of Z results" — minor wording choice; caller can omit/override if needed in the future.

## G. Unverified

- Did not run `npm run build` or `npm run lint` — no dev server was started.
- Did not verify `pages-pagination.tsx` / `pages-pagination-client.tsx` content — out of scope.
- Did not test edge cases: page=0, page=totalPages+1, empty result set (total=0), pageSize exceeding total.
- `components/ui/select.tsx` full props API not verified — only confirmed exports exist.
- Line numbers for tab files (roles-tab, permissions-tab, groups-tab, users-tab) are approximate — `<RbacTabPaginationClient ... />` renders at the end of each tab.

## H. Exact Implementation Plan

### New file

`app/(protected)/admin/_components/pagination/data-table-pagination.tsx` — single shared `'use client'` component. See full code in `docs/plans/...` plan file (sections "The Goal Prompt" / "Build the shared component").

Props:
```ts
{
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  pageSizeOptions?: number[];          // default [10, 25, 50]
  siblingCount?: number;               // default 1
}
```

Behavior:
- Uses `useRouter()` + `usePathname()` to push `?page` / `?pageSize` while preserving other URL params.
- Page-size change resets to `?page=1`.
- Boundary check on prev/next via `aria-disabled` + `pointer-events-none opacity-50`.
- Pure helper `buildPageList(page, totalPages, siblingCount)` produces the page-number sequence with ellipsis.

### Files to modify (6 surfaces)

1. `app/(protected)/admin/courts/page.tsx` — replace `<CourtsPaginationClient ... />` with `<DataTablePagination page pageSize totalPages total />`
2. `app/(protected)/admin/bookings/page.tsx` — same swap with `<BookingsPaginationClient ... />`
3. `app/(protected)/admin/rbac/_components/roles-tab.tsx` — replace `<RbacTabPaginationClient ... />` with `<DataTablePagination ... />`
4. `app/(protected)/admin/rbac/_components/permissions-tab.tsx` — same swap
5. `app/(protected)/admin/rbac/_components/groups-tab.tsx` — same swap
6. `app/(protected)/admin/rbac/_components/users-tab.tsx` — same swap

**Note**: `app/(protected)/admin/rbac/page.tsx` does NOT render pagination directly — it passes props to the 4 tab components. No direct edit needed there.

### Files to delete (6 duplicates)

1. `app/(protected)/admin/courts/_components/courts-pagination.tsx`
2. `app/(protected)/admin/courts/_components/courts-pagination-client.tsx`
3. `app/(protected)/admin/bookings/_components/bookings-pagination.tsx`
4. `app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx`
5. `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination.tsx`
6. `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx`

Also remove their imports from any remaining callers (grep for deleted names; replace with `DataTablePagination` first).

## I. Verification Commands (Phase 3)

```bash
# 1. TypeScript build — zero errors
npm run build

# 2. Lint
npm run lint

# 3. No dangling imports of old pagination files
rg "courts-pagination|bookings-pagination|rbac-tab-pagination" app components lib

# 4. DataTablePagination used once per named page (courts, bookings, roles, permissions, groups, users = 6 hits)
rg "<DataTablePagination" app

# 5. Confirm shadcn primitive is composed (only in new file)
rg "PaginationLink|PaginationPrevious|PaginationNext|PaginationEllipsis" app components
```

## J. Done Criteria

- All 6 surfaces render through `<DataTablePagination />`.
- 6 duplicate files are deleted.
- `npm run build` + `npm run lint` are green.
- Manual click-through of each page behaves as before.
- Task 3 in `docs/tracker/tasks.md` is marked ✅.

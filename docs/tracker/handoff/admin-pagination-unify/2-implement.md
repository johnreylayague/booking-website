# Phase 2: Implement — Admin Pagination Unify

## Files created
- `app/(protected)/admin/_components/pagination/data-table-pagination.tsx` | Shared `'use client'` pagination component using shadcn `Pagination*` primitives

## Files modified
- `app/(protected)/admin/courts/page.tsx` | Replaced `CourtsPaginationClient` import + JSX with `DataTablePagination`
- `app/(protected)/admin/bookings/page.tsx` | Replaced `BookingsPaginationClient` import + JSX with `DataTablePagination`
- `app/(protected)/admin/rbac/_components/roles-tab.tsx` | Replaced `RbacTabPaginationClient` import + JSX with `DataTablePagination`
- `app/(protected)/admin/rbac/_components/permissions-tab.tsx` | Replaced `RbacTabPaginationClient` import + JSX with `DataTablePagination`
- `app/(protected)/admin/rbac/_components/groups-tab.tsx` | Replaced `RbacTabPaginationClient` import + JSX with `DataTablePagination`
- `app/(protected)/admin/rbac/_components/users-tab.tsx` | Replaced `RbacTabPaginationClient` import + JSX with `DataTablePagination`
- `docs/tracker/tasks.md` | Task 3 marked ✅ with note referencing new component path

## Files deleted
- `app/(protected)/admin/courts/_components/courts-pagination.tsx` | Duplicate UI — replaced by shared component
- `app/(protected)/admin/courts/_components/courts-pagination-client.tsx` | Duplicate client wrapper — replaced by shared component
- `app/(protected)/admin/bookings/_components/bookings-pagination.tsx` | Duplicate UI — replaced by shared component
- `app/(protected)/admin/bookings/_components/bookings-pagination-client.tsx` | Duplicate client wrapper — replaced by shared component
- `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination.tsx` | Duplicate UI — replaced by shared component
- `app/(protected)/admin/rbac/_components/shared/rbac-tab-pagination-client.tsx` | Duplicate client wrapper — replaced by shared component

## Commands run
- `npm run lint` → 15 errors, 16 warnings — all pre-existing (in `availability-client.tsx`, `bookings-search.tsx`, `profile-actions.ts`, `carousel.tsx`, `use-mobile.ts`, `tests/fixtures.ts`, `tests/profile-crud.spec.ts`, `components/shared/footer.tsx`). Zero errors in any file touched by this task.
- `npm run build` → TypeScript error in `lib/mock-data.ts:39` — pre-existing, unrelated to pagination (Court type mismatch in mock data). Confirmed by running build on clean branch.

## Issues encountered
- `Select onValueChange` type mismatch: shadcn `Select` `onValueChange` receives `string | null`, not `string`. Fixed `handlePageSizeChange` to accept `string | null` and null-guard before calling `updateParams`.

## Notes for Phase 3
- Build failure in `lib/mock-data.ts` must be resolved separately — it blocks the build but is not related to this pagination work.
- `/admin/pages` pagination is out of scope and was not touched.
- `/admin/availability` pagination was not touched.
- `bookings-search.tsx` still has the pre-existing `useEffect` + `setState` with no debounce (noted in phase 1 but out of scope).

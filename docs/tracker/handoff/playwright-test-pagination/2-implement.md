# Phase 2: Implement — Playwright Test for DataTablePagination

## Files created
- `tests/admin/data-table-pagination.spec.ts` | Playwright spec validating the shared `DataTablePagination` component on all 6 admin surfaces (courts, bookings, 4 RBAC tabs) with 8 scenarios each or per-surface

## Files modified
- <none expected> | <reason>

## Commands run
- (Do NOT run `npx playwright test` — that's Phase 3)

## Issues encountered
- <none> | <issue + resolution>

## Notes for Phase 3
- `tests/admin/data-table-pagination.spec.ts` assumes dev server is already running (`npm run dev`); there is no `webServer` auto-start in `playwright.config.ts`.
- `bookings-search.tsx` does NOT use `input[type="search"]` (it uses raw `Input` without `type="search"`), so Scenario 6 (search) is skipped for the Bookings surface — only courts + 4 RBAC tabs exercise search.
- The ellipsis test (Scenario 8) targets `/admin/courts?page=5` — requires enough seed data to have at least 5 pages; skip with `test.skip` if courts dataset is small.
- Existing `admin-rbac-pagination-search.spec.ts` tests for first/last page buttons (`aria-label="Go to first page"`, `"Go to last page"`) which are ABSENT from the new `DataTablePagination` — those old tests will fail against the new component. This is expected and documented in Phase 1 handoff.
- Status text regex: `/Showing \d+[–\- to]+\d+ of \d+ results/` covers both `–` (en-dash, rendered by shadcn) and `-` or ` to ` as seen in older tests.
- RBAC tab-switch scenario (Scenario 7) uses sidebar link `a[href="/admin/rbac?tab=permissions"]` to change tabs — confirms each tab resets page to 1 independently.

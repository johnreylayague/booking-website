# Phase 1: Explore — Playwright Test: DataTablePagination

## A. Existing Playwright Setup

### Config file
**Path:** `playwright.config.ts`

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  use: {
    headless: true,
  },
});
```

Key observations:
- `testDir: './tests'` — tests are at `tests/` (worktree root)
- `timeout: 30000` — 30 second timeout per test
- **No `baseURL`** set — existing tests hardcode URLs (`http://localhost:3000`, `http://localhost:4002`, `http://localhost:4003`)
- **No `webServer` config** — dev server must be running before `npx playwright test`
- **No `projects` / browser matrix** — single `headless: true` run
- **No `retries`** set — defaults to 0

### Existing test directory structure

All 17 spec files under `tests/`:

| Spec file | 1-line description |
|---|---|
| `tests/admin-availability.spec.ts` | Admin availability page smoke tests |
| `tests/admin-courts-crud.spec.ts` | CRUD operations on courts list |
| `tests/admin-courts-pagination-search.spec.ts` | Pagination + search on `/admin/courts` (uses OLD pagination) |
| `tests/admin-dashboard-permission.spec.ts` | Admin dashboard permission guard |
| `tests/admin-navigation.spec.ts` | Sidebar navigation between admin sub-pages |
| `tests/admin-pages-pagination-search.spec.ts` | Pagination + search on `/admin/pages` |
| `tests/admin-pages-sort-order.spec.ts` | Sort order on `/admin/pages` |
| `tests/admin-rbac-crud.spec.ts` | CRUD on RBAC roles/permissions/groups/users |
| `tests/admin-rbac-pagination-search.spec.ts` | Pagination + search on all 4 RBAC tabs (uses OLD pagination with first/last buttons) |
| `tests/auth-debug.spec.ts` | Debug: signup/login flow |
| `tests/auth-protected-redirects.spec.ts` | Unauthenticated access redirects to login |
| `tests/auth-redirect.spec.ts` | Auth redirect after login |
| `tests/auth.spec.ts` | Customer auth |
| `tests/customer-bookings-tabs.spec.ts` | Customer booking tabs |
| `tests/customer-flow.spec.ts` | Full customer booking flow |
| `tests/full-booking-flow.spec.ts` | End-to-end booking flow |
| `tests/profile-crud.spec.ts` | Customer profile CRUD |

### Existing helpers / fixtures

**`tests/helpers.ts`** exports:
- `adminLogin(page: Page)` — fills `/auth/admin/login` with `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars, clicks "sign in" button, waits for URL matching `/\/admin(\/|$)/` with 15s timeout
- `customerLogin(page, email, password)` — customer login at `/auth`
- `customerSignup(page, name, email, password)` — customer signup at `/auth`
- `staffLogin(page, email, password)` — staff login at `/auth/staff/login`
- `verifySession(page, expectedEmail?)` — calls `GET /api/auth/get-session`
- `clearSession(page)` — removes session cookie
- `uniqueEmail(prefix)` / `uniqueSlug(prefix)` — timestamp-based test data factories
- `captureConsoleErrors(page)` — collects `console.error` messages

**`tests/fixtures.ts`** — extends Playwright `base` with a `uniqueEmail` fixture.

## B. Auth Flow for Admin Pages

### Admin login URL
`/auth/admin/login` — served by `app/(public)/auth/admin/login/page.tsx`

Form fields: `input[name="email"]`, `input[name="password"]`
Submit button: matches `/login as admin/i`
On success: `router.push('/admin')` + `router.refresh()`

### Session cookie name
Tests match by `cookie.name.includes('session_token')` — cookie name is set by better-auth.

### How existing tests authenticate
All admin tests use **programmatic form-based login** via `adminLogin(page)` from `tests/helpers.ts`:
1. `page.goto('/auth/admin/login')`
2. Fill `input[name="email"]` and `input[name="password"]`
3. Click button matching `/sign in/i`
4. `page.waitForURL(/\/admin(\/|$)/, { timeout: 15_000 })`

### Test user credentials
```ts
const email = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const password = process.env.ADMIN_PASSWORD ?? 'Admin123!';
```
Seeded by `prisma/seed.ts:195-225` — creates a `User` + `Account` with hashed password via `better-auth/crypto`. Admin assigned to `Administrators` group.

## C. Pagination Contract from `data-table-pagination.tsx`

### Wrapping element
Outer `<div>` has no `data-slot`. Inner: `<Pagination>` = `nav[role="navigation"]`.
Selector: `nav[role="navigation"]`

### Status text
Pattern: `text=/Showing \d+–\d+ of \d+ results/` (or `\d+ to \d+` depending on rendering — see actual file)

### Page-size Select
Selector: `button[aria-label="Rows per page"]`
Options: `10`, `25`, `50` (`DEFAULT_PAGE_SIZE_OPTIONS`)

### Prev/Next buttons
- Prev: `button[aria-label="Go to previous page"]`
- Next: `button[aria-label="Go to next page"]`
- At page 1: `aria-disabled="true"` + classes `pointer-events-none opacity-50`
- At last page: `aria-disabled="true"` + classes `pointer-events-none opacity-50`

### Numbered page links
Each page number renders as `<a>` inside `<PaginationItem>` (which is `<li>`). Current page has `isActive={true}` (outline variant).

### Ellipsis
`<PaginationEllipsis />` renders `<span>` with `...` content and `aria-hidden`. Selector: `nav[role="navigation"] span:has-text("...")` — but verify exact rendering.

### First / Last page buttons
**NOT present in new `DataTablePagination`** — only Prev and Next. Old per-surface components had them with `aria-label="Go to first page"` / `aria-label="Go to last page"`. Existing tests in `admin-rbac-pagination-search.spec.ts` that assert on those will FAIL against the new component.

## D. Test Data Requirements

### Database
- **Real MariaDB via docker-compose** — `mariadb:10.6.24`
- **Connection:** `DATABASE_URL` in `.env`
- **Prisma adapter:** `@prisma/adapter-mariadb`
- **No test DB isolation** — tests share dev MySQL

### Models per surface
| Surface | Prisma model | Seedable via |
|---|---|---|
| `/admin/courts` | `Court` | `prisma/court-seed.ts`; main seed creates no courts |
| `/admin/bookings` | `Booking` | seed creates `user-1` |
| `/admin/rbac?tab=roles` | `Role` | seed creates admin/super-admin/staff/customer |
| `/admin/rbac?tab=permissions` | `Permission` | seed creates all `PERMISSION_DEFINITIONS` |
| `/admin/rbac?tab=groups` | `Group` | seed creates administrators/super-admins/staff-team/customers |
| `/admin/rbac?tab=users` | `User` | seed creates admin user from `ADMIN_EMAIL` |

### Minimum data
Default `pageSize = 10` → need **≥ 11 rows** on each surface for 2 pages.
- RBAC surfaces (roles, permissions, groups, users) are seeded with system data — likely enough
- Courts and bookings may need extra seeding before tests run

### Seed commands
```bash
npx tsx prisma/seed.ts
```

## E. Reuse vs New

### REUSE `adminLogin` from `tests/helpers.ts`
```ts
import { adminLogin } from '../helpers';
test.beforeEach(async ({ page }) => {
  await adminLogin(page);
});
```

### REUSE sidebar nav patterns from `tests/admin-navigation.spec.ts`
Uses `a[href="/admin/courts"]` etc. No new helper needed.

### URL building
All existing tests use raw `page.goto(url + '?page=2')` and `page.waitForURL(/page=2/)`. Continue with raw URLs.

### Gaps to fill
- No fixture for seeding courts/bookings before a pagination test
- No helper for tab switching with pagination preservation
- No existing test for ellipsis rendering
- No existing test for prev/next `aria-disabled` boundary on the new unified component

## F. CI / Run Command

### Exact command
```bash
npx playwright test tests/admin/data-table-pagination.spec.ts
```

### Dev server requirement
**Dev server must be running first.** No `webServer` auto-start config.

```bash
# Terminal 1
npm run dev

# Terminal 2
npx playwright test tests/admin/data-table-pagination.spec.ts
```

### Headless vs headed
Config: `headless: true`. Debug: `--headed`.

### Env vars
```bash
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=Admin123!
DATABASE_URL=mysql://...
BETTER_AUTH_SECRET=...
```

## G. Risks / Assumptions

1. **No webServer auto-start** — manual `npm run dev` required before tests.
2. **Real MariaDB required** — `docker-compose up -d` must be running.
3. **First/last page buttons absent in new component** — old tests asserting `aria-label="Go to first page"` / `"Go to last page"` will break.
4. **Courts and bookings need seed data** — assume pre-existing seed; skip page-2 tests when total < pageSize.
5. **RBAC tab pagination state is URL-serialized** — tab switching via `page.goto` may reset page to 1 depending on URL handling.
6. **Admin credentials in environment** — fall back to `admin@example.com` / `Admin123!` if not set.

## H. Proposed Test File Path and Outline

### Path
`tests/admin/data-table-pagination.spec.ts`

### Outline (key scenarios per surface)
1. Renders pagination block + status text (`nav[role="navigation"]` visible, status text pattern matches)
2. Click next page → URL has `?page=2`, prev enabled, status shows new range
3. Change rows-per-page 10→25 → URL has `?pageSize=25&page=1`
4. At page=1, prev button is `aria-disabled="true"` and visually disabled
5. At last page (e.g. `?page=999` clamped to last), next button is `aria-disabled="true"`
6. Search input → URL adds `?search=…&page=1` (page resets)
7. RBAC: switching tabs preserves per-tab state (each tab independently pages)
8. Ellipsis renders when totalPages > 7

### Reuse existing test patterns
- `adminLogin` from `helpers.ts`
- Sidebar nav selectors
- Raw URL building

## I. Out of Scope

- Re-running build / lint / TypeScript checks (handled in pagination-unify 3-verify)
- Adding new dependencies
- Cross-browser matrix beyond what's configured
- Mobile / responsive testing
- `/admin/pages` and `/admin/availability` (excluded from task scope)

## J. Reference handoffs

- `docs/tracker/handoff/admin-pagination-unify/1-explore.md` — pagination refactor context
- `docs/tracker/handoff/admin-pagination-unify/2-implement.md` — what was changed
- `docs/tracker/handoff/admin-pagination-unify/3-verify.md` — verify result

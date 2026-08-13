# Testing Guide

Read this file before creating or running Playwright tests.

## Application Under Test

**Booking Website** — sports court booking platform for Metro Manila.
Next.js 16 + better-auth + Prisma + MySQL.
Dev server: `http://localhost:3000` (must be running).

## Read Order

1. `APP_MAP.md` — understand navigation
2. `TEST_USERS.md` — know your test accounts
3. `WORKFLOWS.md` — plan your user journeys
4. `docs/testing/pages/<relevant-page>.md` — check page spec
5. Begin testing

## Global Rules

### Selectors
- **Never guess selectors.** Inspect the actual DOM first.
- **Prefer stable selectors** in this order:
  1. `data-testid` (add if missing — see `SELECTORS.md`)
  2. `page.getByRole()` / `page.getByLabel()` / `page.getByText()`
  3. `input[name="..."]` / `button[type="submit"]` for forms
  4. CSS selectors only as last resort
- **Text selectors** — use `button:has-text('...')` for visible button labels
- **Heading verification** — use `page.getByRole('heading', { name: /.../i })`

### Navigation
- Always **verify URL after navigation** — use `await expect(page).toHaveURL(/pattern/)`
- Use `page.waitForLoadState('networkidle')` after page.goto
- For auth flows, use `page.waitForURL()` with patterns rather than fixed timeouts
- Record every page visited during a test

### Assertions
- Verify **page heading** on every new page load
- Check for **console errors** (Error level) after key actions
- Check for **failed network requests** after form submissions
- Verify **toast notifications** for success/error feedback
- Validate **redirect behavior** for auth-gated pages

### Auth Flows
- Login pages: fill `input[name="email"]` and `input[name="password"]`
- Submit with `button[type="submit"]`
- Customer auth at `/auth` uses tabbed UI — switch tabs with `button:has-text('Sign Up')` or `button:has-text('Login')`
- Admin auth at `/auth/admin/login` — single form, no tabs
- Staff auth at `/auth/staff/login` — single form, no tabs

### Failures
- **Stop on unexpected behavior** — investigate before continuing
- **Never swallow failures** — let tests fail and report
- On console errors: capture the error text and attach to the test failure
- On network failures: log the failed request URL and status code

### Test Data
- Use **unique per-run data** — append `Date.now()` or a random suffix to avoid collisions
- Never hardcode IDs or UUIDs that may not exist in a fresh seed
- Do not assume a specific database state — each test should set up its own prerequisites

### Naming
- Test file naming: `<area>-<feature>.spec.ts` (e.g. `admin-rbac-crud.spec.ts`)
- Page spec files: `<page-name>.md` (e.g. `admin-rbac.md`)

## Running Tests

```bash
# Start dev server first
npm run dev

# Run all tests
npx playwright test

# Run specific test file
npx playwright test tests/admin-rbac-crud.spec.ts

# Run with UI
npx playwright test --ui
```

## Existing Test Files

These exist and are maintained — do not duplicate their coverage:

- `tests/auth.spec.ts` — login form validation, signup, session
- `tests/customer-flow.spec.ts` — home, court detail, bookings, profile, admin pages
- `tests/admin-rbac-crud.spec.ts` — RBAC CRUD smoke tests
- `tests/admin-courts-crud.spec.ts` — courts CRUD
- `tests/admin-courts-pagination-search.spec.ts` — courts pagination/search
- `tests/admin-availability.spec.ts` — availability management
- `tests/admin-pages-sort-order.spec.ts` — pages sort order
- `tests/full-booking-flow.spec.ts` — end-to-end booking
- `tests/profile-crud.spec.ts` — profile CRUD

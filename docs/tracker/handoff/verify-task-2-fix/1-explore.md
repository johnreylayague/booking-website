# Phase 1 — Explore (verify-task-2-fix)

## Files changed in Task 2 fix

The 2-implement.md reported 8 files; git shows **9 files modified** (the delta includes `docs/prompt/prompt_explore.md`):

| File | What changed |
|------|-------------|
| `services/page-service.ts` | Gate: `hasExactPermission` → `hasPermission` (wildcard prefix-walking) |
| `lib/schemas/court-schema.ts` | `CourtFormState` extended with `ActionResult.FORBIDDEN`/`UNAUTHORIZED`/`UNEXPECTED` discriminated branches |
| `actions/court-actions.ts` | `addCourt`/`updateCourt`/`deleteCourt` — try/catch with discriminated error returns |
| `actions/availability-actions.ts` | `toggleBlockedSlotAction` — return type changed from `Promise<void>` to discriminated union |
| `app/(protected)/admin/courts/_components/add-court-form.tsx` | Client narrows on `result.type` before `onSuccess?.()`; shows toast on FORBIDDEN/UNAUTHORIZED/UNEXPECTED |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` | Same client-side narrowing pattern |
| `app/(protected)/admin/courts/_components/court-actions-cell.tsx` | `handleDelete` narrows on `result.type` before checking `.success` |
| `app/(protected)/admin/availability/_components/availability-client.tsx` | Per-call discriminated result handling replacing bare `try/catch`; toast on FORBIDDEN/UNAUTHORIZED/UNEXPECTED |
| `docs/prompt/prompt_explore.md` | (docs-only delta, not part of the fix) |

## Current git status

```
On branch 20-fix-no-redirect
Changes not staged for commit:
  modified:   actions/availability-actions.ts
  modified:   actions/court-actions.ts
  modified:   app/(protected)/admin/availability/_components/availability-client.tsx
  modified:   app/(protected)/admin/courts/_components/add-court-form.tsx
  modified:   app/(protected)/admin/courts/_components/court-actions-cell.tsx
  modified:   app/(protected)/admin/courts/_components/edit-court-dialog.tsx
  modified:   docs/prompt/prompt_explore.md
  modified:   lib/schemas/court-schema.ts
  modified:   services/page-service.ts

Untracked (from prior goal run):
  docs/tracker/handoff/fix-task-2-forbidden-redirect/
```

All 9 expected files are present. No unexpected modifications.

## Existing Playwright specs

| File | What it tests |
|------|---------------|
| `tests/admin-courts-crud.spec.ts` | Full CRUD cycle for courts: cold-load list, add court, edit court, delete court, full CRUD sequence. No auth check — assumes already authenticated via `page.goto('/admin/courts')` |
| `tests/admin-availability.spec.ts` | Blocked slot persistence after save on `/admin/availability`. Navigates directly to page (no explicit login), selects a court, toggles a slot, saves |
| `tests/auth-protected-redirects.spec.ts` | Unauthenticated redirects to login pages (`/admin` → `/auth/admin/login`, etc.), authenticated admin/customer no-redirect flows, `/forbidden` for unauthorized customer → `/admin`, session management |
| `tests/auth-redirect.spec.ts` | Authenticated users redirected away from login pages, unauthenticated users can access login pages, cross-role access |
| `tests/auth-debug.spec.ts` | Debug specs for signup and login flows — not regression tests |
| `tests/admin-navigation.spec.ts` | Sidebar navigation between admin sub-pages, admin pages load without console errors (4 pages checked) |
| `tests/admin-dashboard-permission.spec.ts` | Regression: admin lands on `/admin`, dashboard renders with real data, no `ForbiddenError` for `bookings.*` in console |

## Coverage matrix

| Scenario (Task 2) | Covered by which spec? | Gap? |
|---|---|---|
| 1. Cold-load `/admin/courts` (no redirect to `/forbidden`) | `admin-courts-crud.spec.ts:8` (line 8: `page.goto('/admin/courts')` + wait for heading). Also `admin-navigation.spec.ts:78-86` checks no console errors on 4 admin pages | None — covered |
| 2. Edit court → Save Changes → stays on `/admin/courts` (no redirect) | `admin-courts-crud.spec.ts:47-84` — waits for dialog close, verifies updated name in table. No redirect observed | None — covered |
| 3. Add court → submit → stays on `/admin/courts` (no redirect) | `admin-courts-crud.spec.ts:25-45` — waits for dialog close, verifies new court in table. No redirect observed | None — covered |
| 4. Delete court → stays on `/admin/courts` (no redirect) | `admin-courts-crud.spec.ts:86-111` — waits for row removal, no redirect observed | None — covered |
| 5. Cold-load `/admin/availability` (no redirect to `/forbidden`) | `admin-availability.spec.ts:6` (`page.goto('/admin/availability')` + heading wait). Also `admin-navigation.spec.ts:47-54` (sidebar nav to availability) | None — covered |
| 6. Save time slots on `/admin/availability` → stays on page (no redirect) | `admin-availability.spec.ts:36-43` — clicks Save Changes, waits, verifies slot state. No redirect | None — covered |
| 7. Staff (no `pages.courts` grant) → `/admin/courts` → redirected to `/forbidden` | **NOT covered** — `auth-protected-redirects.spec.ts:71-78` tests customer → `/admin` (different role check), not staff → `/admin/courts` | **GAP** |
| 8. Customer (no `pages.courts` grant) → `/admin/courts` → redirected to `/forbidden` | **NOT covered for courts specifically** — `auth-protected-redirects.spec.ts:71-78` tests `/admin` (dashboard), not `/admin/courts` | **GAP** (minor — general pattern is covered by `admin-dashboard-permission.spec.ts`) |
| 9. Admin can navigate to `/admin/courts` via sidebar without redirect | `admin-navigation.spec.ts:19-27` — sidebar link click, `waitForURL`, heading visible | None — covered |

## Test infrastructure

- **Base URL**: No `playwright.config.ts` found — tests use Playwright defaults. `admin-courts-crud.spec.ts`, `admin-availability.spec.ts`, `admin-navigation.spec.ts`, and `admin-dashboard-permission.spec.ts` all navigate via relative URL (`/admin/courts`), which resolves against the server that Playwright launches via `webServer` config or `npx playwright test --ui`. `auth-redirect.spec.ts` explicitly uses `BASE = 'http://localhost:3001'`. The admin specs assume port 3000 (dev server).
- **Auth helpers** (`tests/helpers.ts`):
  - `adminLogin(page)` — uses `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars, logs in via `/auth/admin/login`, waits for `/admin`
  - `staffLogin(page, email, password)` — via `/auth/staff/login`
  - `customerLogin(page, email, password)` — via `/auth`
  - `customerSignup(page, name, email, password)` — via `/auth` signup tab
  - `clearSession(page)`, `verifySession(page, email?)`, `uniqueEmail(prefix)`, `captureConsoleErrors(page)`
- **Required env vars**: `ADMIN_EMAIL` (default: `admin@example.com`), `ADMIN_PASSWORD` (default: `Admin123!`). No `BASE_URL` var is defined; tests hardcode `http://localhost:3000` or `3001` inline.

## Gaps to fill in Phase 2

| Gap | Severity | Notes |
|-----|----------|-------|
| Staff with no `pages.courts` grant → `/admin/courts` should redirect to `/forbidden` | Medium | No spec tests this specific page-level forbidden case for staff. `auth-protected-redirects.spec.ts` tests `/admin` (dashboard) forbidden for customer, not courts |
| Customer with no `pages.courts` grant → `/admin/courts` → `/forbidden` | Low | Pattern is tested for `/admin` dashboard in `auth-protected-redirects.spec.ts:71-78`, but not specifically for `/admin/courts` |

## Risks / blockers

- **Pre-existing build failure**: `lib/mock-data.ts:39` has a TypeScript error (Court type missing `uuid`, `venueDbId`, `sportTypeDbId`, `sportTypeName` properties). This blocks `npm run build` but not `npm run dev` or Playwright tests.
- **No `playwright.config.ts`**: Playwright will use default configuration. Tests that navigate via relative URL (`/admin/courts`) will hit whatever port Playwright launches. The `auth-redirect.spec.ts` hardcodes `http://localhost:3001` — if no server runs there, those tests will fail.
- **DB seeding assumption**: All admin specs assume seeded admin/staff/customer users exist with the expected roles and permissions (admin with `pages.*`, staff without `pages.courts`, customer without `pages.courts`). If the DB is reseeded without these, the specs will fail.
- **Prior run E2E failure**: The 3-verify.md from the prior goal reported all 120 E2E tests failing due to wrong BASE URL (ports 4002/4003 vs actual 3000/3001). The 40-pass result was from a correctly configured separate run. Phase 3 must ensure the correct port is used.
- **Pre-existing lint errors**: 15 pre-existing lint errors in unrelated files (`profile-actions.ts`, `availability-client.tsx:72`, `bookings-search.tsx`, `footer.tsx`, `carousel.tsx`, `use-mobile.ts`, `tests/fixtures.ts`, `tests/profile-crud.spec.ts`) — not introduced by this fix.

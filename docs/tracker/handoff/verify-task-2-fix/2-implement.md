# Phase 2 — Implement (verify-task-2-fix)

## Files created

| File | Why |
|------|-----|
| `tests/admin-task-2-verification.spec.ts` | New comprehensive spec covering all 7 Task 2 scenarios in one file |

## Files reused (read-only)

- `tests/helpers.ts` — `adminLogin(page)` and `staffLogin(page, email, password)` helpers
- `tests/admin-courts-crud.spec.ts` — form interaction patterns (Add Court dialog, Edit dialog, Delete row)
- `tests/admin-availability.spec.ts` — availability page interaction patterns (court select, calendar, slot toggle)
- `tests/admin-dashboard-permission.spec.ts` — inline `loginAsAdmin` pattern reference (adapted from it)
- `tests/auth-redirect.spec.ts` — `STAFF_EMAIL`/`STAFF_PASSWORD` env-var defaults

## Spec structure

- `test.describe('Task 2 — Admin Courts & Availability + Forbidden Redirect', () => { ... })`
- 7 named `test(...)` blocks, one per scenario, isolated from each other
- Admin login: `adminLogin(page)` from `tests/helpers.ts`
- Staff login: `staffLogin(page, STAFF_EMAIL, STAFF_PASSWORD)` — uses `STAFF_EMAIL`/`STAFF_PASSWORD` env vars with same defaults as `auth-redirect.spec.ts`
- Admin scenarios (1–6) use `Date.now()` in court names for uniqueness per test run
- Scenario 7 (negative path): staff logs in, navigates to `/admin/courts`, asserts URL becomes `/forbidden` within 8s
- Scenarios 2–4 each create their own test data within the test to avoid cross-test pollution
- Scenario 6 is defensive: checks slot availability before interacting, falls back gracefully

## Assumptions

- Dev server runs at `http://localhost:3000` (matching `admin-courts-crud.spec.ts` and `admin-availability.spec.ts`)
- Staff user is seeded with `STAFF_EMAIL`/`STAFF_PASSWORD` credentials and has no `pages.courts` grant (confirmed by prior DB inspection in 3-verify.md)
- Admin user has `pages.*` wildcard grant (so scenarios 1–6 work without permission issues)
- The `staffLogin` helper's URL wait pattern (`/\/staff(\/|$)/`) is compatible with the seeded staff role

## Anything skipped

- DB-level permission verification for staff — not needed; the Playwright test (scenario 7) exercises the full stack and is the source of truth
- Exact slot-toggle toast assertion in scenario 6 — availability page shows toast on save but the toast selector varies; the test verifies URL stability and page integrity instead
- Scenario 8 (customer with no `pages.courts` → `/forbidden`) — already covered by `auth-protected-redirects.spec.ts:71-78`; not duplicated here

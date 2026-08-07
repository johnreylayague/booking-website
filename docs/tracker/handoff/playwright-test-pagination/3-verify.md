# Phase 3 — Playwright Test Verification

## Dev Server Status

- **Running on localhost:3000** — confirmed via `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000` → `200`

## Test Results Summary

| Test Suite | Result | Failure Cause |
|---|---|---|
| `tests/admin/data-table-pagination.spec.ts` | **26/26 FAILED** | `helpers.ts` uses relative URL `/auth/admin/login` — no `baseURL` in playwright config; Playwright cannot resolve it |
| `tests/admin-courts-pagination-search.spec.ts` | **7/7 FAILED** | Redirects to `http://localhost:3000/auth/admin/login?callbackUrl=...` — times out waiting for `h1:has-text("Manage Courts")`. Login page not reached/filled. |
| `tests/admin-rbac-pagination-search.spec.ts` | **19/19 FAILED** | `BASE=http://localhost:4002` in helpers — wrong port, `ERR_CONNECTION_REFUSED` |

## Detailed Failure Analysis

### 1. `data-table-pagination.spec.ts` — 26 failures
- **Root cause**: `tests/helpers.ts` line 11 does `await page.goto('/auth/admin/login')` (relative URL).
  No `baseURL` is set in any playwright config (`playwright.config.ts` does not exist in this worktree).
  Playwright throws: `Protocol error (Page.navigate): Cannot navigate to invalid URL`
- **File**: `tests/helpers.ts:11`
- **Fix needed**: Either set `baseURL: 'http://localhost:3000'` in playwright config, or change helpers to use absolute URL.

### 2. `admin-courts-pagination-search.spec.ts` — 7 failures
- **Root cause**: `beforeEach` goes to `http://localhost:3000/admin/courts` but gets redirected to login.
  The `beforeEach` does not perform login — it only navigates and waits for `h1:has-text("Manage Courts")`.
  Test timeout: `page.waitForSelector: Test timeout of 30000ms exceeded`
- **File**: `tests/admin-courts-pagination-search.spec.ts:4-6`
- **Fix needed**: Add login call in `beforeEach`, or use `adminLogin()` helper.

### 3. `admin-rbac-pagination-search.spec.ts` — 19 failures
- **Root cause**: `BASE = http://localhost:4002` — hardcoded to wrong port.
  `ERR_CONNECTION_REFUSED at http://localhost:4002/auth/admin/login`
- **File**: Likely `tests/helpers.ts` or a shared config
- **Fix needed**: Change BASE to `http://localhost:3000`.

## Key Files

- `tests/helpers.ts` — login helpers; relative URL issue + wrong port in RBAC tests
- `tests/admin/data-table-pagination.spec.ts` — new unified pagination tests; needs `baseURL` fix
- `tests/admin-courts-pagination-search.spec.ts` — old courts tests; needs login in `beforeEach`
- `tests/admin-rbac-pagination-search.spec.ts` — old RBAC tests; BASE points to port 4002

## Next Steps

1. Create `playwright.config.ts` with `baseURL: 'http://localhost:3000'` — fixes relative URL issue in helpers
2. Fix `BASE` constant to `http://localhost:3000` in helpers or wherever RBAC tests read it
3. Add `adminLogin()` call to `beforeEach` in `admin-courts-pagination-search.spec.ts`
4. Re-run tests after fixes

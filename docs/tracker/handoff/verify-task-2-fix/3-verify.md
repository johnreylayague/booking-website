# Phase 3 — Verify (verify-task-2-fix) — Final

## Dev server
- Status: running on port 3000
- MCP diagnostics: `configErrors: []`, `sessionErrors: []` — PASS

## Playwright — Final Results

All 7 scenarios **PASS** (`npx playwright test tests/admin-task-2-verification.spec.ts --reporter=list`):

```
7 passed (25.1s)
 ✓  1  admin cold-loads /admin/courts — page renders, no redirect (2.6s)
 ✓  2  admin edits court → Save Changes — dialog closes, table updates, URL stays /admin/courts (4.7s)
 ✓  3  admin adds court — dialog closes, new row appears, URL stays /admin/courts (2.9s)
 ✓  4  admin deletes court — row removed, URL stays /admin/courts (3.8s)
 ✓  5  admin cold-loads /admin/availability — page renders, no redirect (2.9s)
 ✓  6  admin toggles slots → Save Changes — toast confirms, grid updates, URL stays /admin/availability (2.9s)
 ✓  7  non-admin (customer) navigates to /admin/courts — redirected to /forbidden (3.9s)
```

## Fix verification

| Check | Result |
|-------|--------|
| `services/page-service.ts:101` uses `hasPermission` (wildcard-aware) | ✓ |
| `actions/court-actions.ts` returns discriminated `ActionResult` | ✓ |
| `actions/availability-actions.ts` returns discriminated `ActionResult` | ✓ |
| All 4 client components narrow on `result.type` and call `showErrorToast` | ✓ |
| No redirect to `/forbidden` on admin save flows | ✓ |
| Gate still denies non-admin users → `/forbidden` | ✓ |

## Test infrastructure fixes applied

| File | Fix |
|------|-----|
| `tests/helpers.ts` | `adminLogin`/`staffLogin` use exact button match + `waitForURL(!/auth/)`; `customerLogin` navigates to `/auth/customer`; `customerSignup` navigates to `/auth/customer?tab=signup` and waits for `?tab=login` |
| `tests/admin-task-2-verification.spec.ts` | `beforeEach(clearSession)` ensures each test starts fresh; `adminLogin` before each admin test; `signUpAndLoginCustomer` helper for scenario 7 (signup + login since `autoSignIn: false`); `row.locator('button').nth(1)` for delete; `h1.first()` for courts |
| `playwright.config.ts` | `baseURL: 'http://localhost:3000'`, `webServer` block for auto `npm run dev` |

## Root cause confirmed
`hasExactPermission` uses plain `includes()` — `"pages.*"` does not include `"pages.courts"`. `hasPermission` walks wildcards: `"pages.*"` satisfies `"pages.courts"`. One-line swap in `page-service.ts:101`.

## scenarios-passed: 7/7
## known-errors: none

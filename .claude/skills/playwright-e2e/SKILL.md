---
name: playwright-e2e
description: End-to-end Playwright testing workflow — explore, read docs, plan, implement, run, debug, and maintain
---

# Playwright E2E Testing Workflow

## When to Use

Use this skill when asked to:
- Create new Playwright tests
- Add coverage to existing tests
- Debug or fix failing tests
- Test a new user flow or feature
- Verify a bug fix with a test

## Preamble: Read the Docs First

Before writing any code, **read the testing documentation in this order**:

1. `docs/testing/TESTING.md` — global rules, reading order, conventions
2. `docs/testing/APP_MAP.md` — navigation structure
3. `docs/testing/TEST_USERS.md` — credentials and roles
4. `docs/testing/WORKFLOWS.md` — user journeys
5. `docs/testing/pages/<relevant-page>.md` — page specification

The docs are the **source of truth** for selectors, expected behavior, and workflows.

---

## Workflow

### Step 1: Explore (if not already done)

If the application structure is unknown, explore before anything else:

- Identify frontend framework, routing, and all pages
- Identify authentication implementation and user roles
- Identify existing testing setup and patterns
- Identify how the app starts (`npm run dev` → `http://localhost:3000`)

**Do not assume anything.** Verify every route, selector, and behavior from source code.

### Step 2: Read the Testing Docs

Before writing any test code, read:
- `docs/testing/TESTING.md` (mandatory)
- `docs/testing/APP_MAP.md`
- `docs/testing/WORKFLOWS.md`
- `docs/testing/pages/<target-page>.md`

### Step 3: Plan the Test

Before writing code, state:
- Which **workflow** from `WORKFLOWS.md` this covers
- Which **page specs** are involved
- Which **selectors** from `SELECTORS.md` will be used
- What **assertions** will verify success
- What **existing tests** this does NOT duplicate

If the test covers a new workflow not in `WORKFLOWS.md`, document the workflow there first.

### Step 4: Implement the Test

- Place in `tests/` as `<area>-<feature>.spec.ts`
- Use helpers from `tests/helpers.ts` (login, session, unique email)
- Use selectors from `SELECTORS.md` and page specs
- Follow naming and structure from `TESTING.md`
- Add `data-testid` recommendations to `SELECTORS.md` if fragile selectors were unavoidable

### Step 5: Run the Tests

```bash
# Dev server must be running first
npm run dev

# Run the specific test file
npx playwright test tests/<new-file>.spec.ts

# Run all tests
npx playwright test
```

### Step 6: Debug Failures

For each failure:
1. Investigate the **root cause** — don't just patch symptoms
2. Check if the **documentation is wrong** — update it if the app behavior differs
3. Check if a **selector changed** — update `SELECTORS.md` and page spec
4. Check if a **new feature changed** behavior — update `WORKFLOWS.md`
5. Check for **console errors** — report them
6. Check for **network failures** — report them
7. Re-run after fixes to confirm

**Do not hide failures.** Report what you found and what you fixed.

### Step 7: Update Documentation

When application behavior differs from docs:
- Update the relevant page spec in `docs/testing/pages/`
- Update `WORKFLOWS.md` if a workflow changed
- Update `SELECTORS.md` if selectors changed
- Update `APP_MAP.md` if navigation changed

---

## Selector Priority

Always prefer selectors in this order:

1. **`data-testid`** — most stable (add to components if missing)
2. **`page.getByRole()` / `page.getByLabel()`** — semantic, accessible
3. **`input[name="..."]`** — form fields
4. **`button:has-text('...')`** — visible button labels
5. **CSS selectors** — last resort only

**Never use** fragile selectors like XPath or deeply nested CSS.

---

## Auth Helper Usage

```typescript
import {
  adminLogin,
  customerLogin,
  customerSignup,
  staffLogin,
  uniqueEmail,
  captureConsoleErrors,
} from './helpers';

// Admin test
test('admin can do something', async ({ page }) => {
  await adminLogin(page);
  // ...
});

// Customer test
test('customer can do something', async ({ page }) => {
  const email = uniqueEmail('my-test');
  await customerSignup(page, 'Test User', email, 'password123');
  // ...
});
```

---

## Test Data

- Use `uniqueEmail('prefix')` for unique per-run emails
- Use `Date.now()` or timestamps for unique slugs/names
- Do not hardcode IDs or UUIDs that may not exist in fresh seed

---

## What Exists Already

Do **not** duplicate coverage from these existing files:

| File | Coverage |
|------|----------|
| `tests/auth.spec.ts` | Login form validation, signup, session |
| `tests/customer-flow.spec.ts` | Home, court detail, bookings, profile, admin pages |
| `tests/admin-rbac-crud.spec.ts` | RBAC CRUD smoke tests |
| `tests/admin-courts-crud.spec.ts` | Courts CRUD |
| `tests/admin-courts-pagination-search.spec.ts` | Courts pagination/search |
| `tests/admin-availability.spec.ts` | Availability management |
| `tests/admin-pages-sort-order.spec.ts` | Pages sort order |
| `tests/full-booking-flow.spec.ts` | E2E booking |
| `tests/profile-crud.spec.ts` | Profile CRUD |

Check these files before creating a new test to avoid duplication.

---

## Output Format

When asked to create tests, respond with:

1. **Workflow covered** — which workflow from `WORKFLOWS.md`
2. **Files involved** — test file + any updated docs
3. **Selectors used** — from `SELECTORS.md` or page specs
4. **Assertions** — what the test verifies
5. **How to run** — command to execute

Example:
> **Workflow:** Admin Login → Courts CRUD
> **Test file:** `tests/admin-courts-booking.spec.ts`
> **Selectors:** `button:has-text('Add Court')`, `input[name="name"]`
> **Assertions:** Court added, appears in table, no console errors
> **Run:** `npx playwright test tests/admin-courts-booking.spec.ts`

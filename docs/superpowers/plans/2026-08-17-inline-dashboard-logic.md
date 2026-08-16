# Inline `dashboardForUser` Logic into Protected Layout

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate the `dashboardForUser` function and `dashboard-service.ts` entirely. Instead, `requirePageAccess` returns `perms` so the protected layout can resolve the user's role dashboard inline without a second `getUserPermissions()` call.

**Architecture:** `requirePageAccess` already calls `getUserPermissions(user.id)` (line 90). That result is discarded on success. Instead, return it so the `NoMatchingPageError` catch block can reuse it. `dashboardForUser` is reduced to permission → dashboard mapping and inlined. `dashboard-service.ts` is deleted.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, better-auth, React `cache()`.

**Spec:** This plan — driven by user request: "we just place that code on the layout.tsx itself, we dont need the dashboardforuser function anymore".

## Why This Change

`dashboardForUser` calls `getUserPermissions(user.id)` — but `requirePageAccess` already calls `getUserPermissions(user.id)` on line 90. That call is discarded after use. Both are called in the same request, so the second call is a redundant DB query (React `cache()` would de-duplicate within the same tick, but it's unnecessary work).

By returning `perms` from `requirePageAccess`, the `NoMatchingPageError` catch block can reuse the already-loaded permissions inline — no `dashboardForUser`, no extra `getUserPermissions` call, no `dashboard-service.ts`.

## File Structure

### Created
- None.

### Modified
- `services/page-service.ts` — `requirePageAccess` return type gains `perms: string[]`, returned on success.
- `app/(protected)/layout.tsx` — drop `dashboardForUser` import; inline permission → dashboard mapping in the `NoMatchingPageError` catch block; capture `{ page, user, perms }` from `requirePageAccess`.

### Deleted
- `services/dashboard-service.ts` — deleted entirely. Only one function, only one caller, now replaced inline.

## Affected Callers — Full Inventory

`requirePageAccess` callers in live source:

| File | Line | Usage | Return value used? |
| --- | --- | --- | --- |
| `app/(protected)/layout.tsx` | 46 | `await requirePageAccess(pathname)` | No (void) |
| `app/(protected)/cashier/revenue/export/route.ts` | 49 | `await requirePageAccess('/cashier/revenue')` | No (void) |
| `components/shared/navbar.tsx` | 17 | `const { page } = await requirePageAccess(...)` | Yes — uses `page` only |

All three are compatible: TypeScript allows destructuring a subset of a returned object's properties, so `const { page } = await requirePageAccess(...)` continues to work when `perms` is added.

`dashboardForUser` callers in live source:

| File | Line | Usage |
| --- | --- | --- |
| `app/(protected)/layout.tsx` | 57 | `await dashboardForUser()` (only caller) |
| `services/dashboard-service.ts` | 23 | definition |

Both are replaced by this plan.

---

### Task 1: Update `requirePageAccess` to return `perms`

**Files:**
- Modify: `services/page-service.ts:64-100`

**Interfaces:**
- Consumes: nothing new.
- Produces: `requirePageAccess(pathname)` returns `{ page: PageNavDTO; user: SessionUserDTO; perms: string[] }`.

- [ ] **Step 1: Read the current function**

Confirm lines 64–100 in `services/page-service.ts`. The return type is `{ page: PageNavDTO; user: SessionUserDTO }` and the return statement is `return { page, user };`.

- [ ] **Step 2: Change the return type**

Use `Edit` to change the function signature:

```ts
export async function requirePageAccess(
  pathname: string
): Promise<{ page: PageNavDTO; user: SessionUserDTO; perms: string[] }> {
```

- [ ] **Step 3: Change the return statement**

Change:

```ts
  return { page, user };
```

to:

```ts
  return { page, user, perms };
```

Note: `perms` is already declared at line 90 (`const perms = await getUserPermissions(user.id)`), so no new variable is needed.

- [ ] **Step 4: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors. The `components/shared/navbar.tsx` caller uses `const { page } = await requirePageAccess(...)` — TypeScript allows destructuring a subset.

- [ ] **Step 5: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add services/page-service.ts && git commit -m "refactor(services): requirePageAccess returns perms string[]"
```

---

### Task 2: Inline dashboard logic into the protected layout; delete `dashboard-service.ts`

**Files:**
- Modify: `app/(protected)/layout.tsx`
- Delete: `services/dashboard-service.ts`

**Interfaces:**
- Consumes: `requirePageAccess(...)` returns `{ page, user, perms }`.
- Produces: same `denyRedirect` value for all catch branches.

- [ ] **Step 1: Read the current layout file**

Confirm lines 4–5 (imports), lines 45–62 (try/catch with `dashboardForUser` call).

- [ ] **Step 2: Update imports — drop `dashboardForUser`, add auth constants**

Change lines 4–5:

```ts
import { requirePageAccess } from '@/services/page-service';
import { dashboardForUser } from '@/services/dashboard-service';
```

to:

```ts
import { requirePageAccess } from '@/services/page-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';
```

Add `hasPermission` import from `@/lib/utils/permissions` if not already present in the file.

- [ ] **Step 3: Capture `perms` from `requirePageAccess`**

Change:

```ts
    await requirePageAccess(pathname);
```

to:

```ts
    const { perms } = await requirePageAccess(pathname);
```

Only `perms` is needed for the catch block. `page` and `user` are unused in the layout.

- [ ] **Step 4: Replace the `NoMatchingPageError` catch block**

Change:

```ts
    } else if (error instanceof NoMatchingPageError) {
      // A known-case path that is not in the page table but should still work
      // (e.g. /auth/admin/login — that's in (public) so never reaches this
      // layout, but the fallback is kept defensive). Send signed-in users to
      // THEIR role dashboard — not blindly to /admin, which would only deny
      // non-admin users and land on /forbidden anyway.
      denyRedirect = (await dashboardForUser()) ?? FORBIDDEN_PATH;
```

to:

```ts
    } else if (error instanceof NoMatchingPageError) {
      // A known path with no Page row — send signed-in users to their role
      // dashboard rather than blindly to /forbidden.
      if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) {
        denyRedirect = AUTH_DASHBOARDS.ADMIN;
      } else if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) {
        denyRedirect = AUTH_DASHBOARDS.STAFF;
      } else if (hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)) {
        denyRedirect = AUTH_DASHBOARDS.CASHIER;
      } else if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) {
        denyRedirect = AUTH_DASHBOARDS.CUSTOMER;
      } else {
        denyRedirect = FORBIDDEN_PATH;
      }
```

- [ ] **Step 5: Delete `services/dashboard-service.ts`**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && rm services/dashboard-service.ts
git add -A && git commit -m "refactor(app/protected): inline dashboard logic; delete dashboard-service.ts"
```

- [ ] **Step 6: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 7: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run lint
```

Expected: zero errors.

- [ ] **Step 8: Confirm `dashboardForUser` is gone from source**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "dashboardForUser" services/ app/ lib/ data/ actions/ constants/ 2>/dev/null
```

Expected: zero hits. The function no longer exists anywhere.

- [ ] **Step 9: Confirm `requirePageAccess` return type covers all callers**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "requirePageAccess(" app/ components/ 2>/dev/null
```

Expected: three callers — `layout.tsx` (captures `perms`), `cashier/revenue/export/route.ts` (void), `navbar.tsx` (captures `{ page }`).

---

### Task 3: Verify — run the Playwright regression test

**Files:**
- Read-only: `tests/auth-no-matching-page-fallback.spec.ts`

**Note:** This test was confirmed to fail against the pre-existing cashier login environment issue before this plan's changes. If the test passes, the refactor is confirmed. If it still fails, the failure is in the login helper, not in our code.

- [ ] **Step 1: Start the dev server on port 3002**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx next dev -p 3002 2>&1 &
sleep 10
curl -s -o /dev/null -w "%{http_code}" http://localhost:3002/
```

Expected: `200`. If port 3002 is already in use, kill the existing process first (`taskkill //PID <pid> //F`).

- [ ] **Step 2: Run the regression test**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx playwright test tests/auth-no-matching-page-fallback.spec.ts 2>&1
```

Expected: 1 passed. If it fails in the login helper, that is the pre-existing environment issue — not a regression from this refactor.

- [ ] **Step 3: Kill the dev server**

Kill the background process started in Step 1.

- [ ] **Step 4: No commit**

This is verification only. The deliverable commits are Tasks 1 and 2.

---

## Self-Review

**1. Spec coverage:**
- "Update `requirePageAccess` to return `perms`" — Task 1 Step 2 (signature change) and Step 3 (return statement change).
- "Inline dashboard logic in layout.tsx" — Task 2 Steps 2-4 (import changes, capture `perms`, replace catch block).
- "Delete `dashboard-service.ts`" — Task 2 Step 5.
- "Verify nothing broke" — Task 3.

**2. Placeholder scan:**
- No "TBD", "TODO", or "implement later" markers.
- Every code block contains concrete code.
- All three `requirePageAccess` callers are named with exact file:line references.

**3. Type consistency:**
- `requirePageAccess` return type: `Promise<{ page: PageNavDTO; user: SessionUserDTO; perms: string[] }>` — Task 1.
- `hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)` — correct type for `perms` is `string[]`, matching `hasPermission` signature (`lib/utils/permissions.ts:25`).
- `navbar.tsx` caller: `const { page } = await requirePageAccess(...)` — continues to work because TypeScript allows subset destructuring.
- `AUTH_PERMISSIONS` and `AUTH_DASHBOARDS` already imported and used in the deleted `dashboard-service.ts` — same constants, same values.
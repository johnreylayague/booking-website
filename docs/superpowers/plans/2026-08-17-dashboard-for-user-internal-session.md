# `dashboardForUser`: Resolve Session Internally

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `dashboardForUser` self-contained — resolve the session internally via `getSessionUserDTO()` instead of taking a `userId` parameter, and throw `UnauthorizedError` when no session exists. Update the one caller to match.

**Architecture:** The function moves from "data lookup parameterized by id" to "authenticated helper that owns its own session check" — matching the established pattern in `services/permission-service.ts:14-18` (`requirePermission`) and `services/page-service.ts:64-71` (`requirePageAccess`). The return type stays `Promise<string | null>` because `null` still means "user has none of the four dashboard access keys" (a defensive fallback the caller maps to `/forbidden`). Only the *no-session* path changes from "return `null`" to "throw `UnauthorizedError`".

**Tech Stack:** Next.js 16 App Router, TypeScript strict, React Server Components, better-auth.

**Spec:** This plan — driven by user request: "instead of using a parameter userId, on this function dashboardForUser can we just add `const user = await getSessionUserDTO(); if (!user) { throw new UnauthorizedError(); }` instead of having this function get an argument userId, why not call it inside".

## Why this change

`services/dashboard-service.ts:14` is the only helper in the service layer that takes a raw `userId` instead of resolving the session itself. The other two services that need the current user (`permission-service.ts:14` and `page-service.ts:64`) both:
1. Call `getSessionUserDTO()` internally
2. Throw `UnauthorizedError` on no session
3. Return `Promise<...>` (never `null`) on success path

`dashboardForUser` is the odd one out — its `(userId: string)` signature forces every caller to (a) already have a session-resolved user on hand and (b) do their own no-user branching. Once `dashboardForUser` owns its own session check, the layout's pre-fetch becomes dead code (its only consumer was the `dashboardForUser(user.id)` call), so this plan also removes it.

`getSessionUserDTO` is `cache()`-wrapped (`data/auth.ts:10-12`), so resolving the session inside `dashboardForUser` adds **zero extra DB queries** in the layout's existing flow — the React `cache()` de-duplicates against the layout's earlier `getSessionUserDTO()` call. (After Task 2 removes that earlier call, the session is resolved exactly once per request, inside `dashboardForUser`.)

## File Structure

### Modified
- `services/dashboard-service.ts` — drop the `userId` parameter; resolve session internally; throw `UnauthorizedError` on no session. Doc comment updates to reflect new contract.
- `app/(protected)/layout.tsx` — drop the `.id` argument at the single call site, AND remove the now-dead `const user = await getSessionUserDTO()` at line 44 (its only consumer was the `dashboardForUser` call). Drop the `getSessionUserDTO` import too. Also drop the `user ? ... : null` guard at line 62 — by the time the catch block runs, `requirePageAccess` has already validated the session, so the lookup is guaranteed to succeed.

### Not modified
- `services/permission-service.ts` — already uses the target pattern (`requirePermission`).
- `services/page-service.ts` — already uses the target pattern (`requirePageAccess`).
- `tests/auth-no-matching-page-fallback.spec.ts` — already covers the live caller path; still passes after the refactor.

## Affected Callers — Full Inventory

`dashboardForUser` references in live source (before this plan):

| File | Line | Usage |
| --- | --- | --- |
| `services/dashboard-service.ts` | 14 | function definition (takes `userId: string`) |
| `app/(protected)/layout.tsx` | 5 | import |
| `app/(protected)/layout.tsx` | 44 | `const user = await getSessionUserDTO()` (only consumed by line 62) |
| `app/(protected)/layout.tsx` | 6 | `getSessionUserDTO` import |
| `app/(protected)/layout.tsx` | 62 | `await dashboardForUser(user.id)` (single caller) |

After this plan:
- `services/dashboard-service.ts` — function takes no `userId`; resolves session internally.
- `app/(protected)/layout.tsx` — single call site drops the `.id` argument AND the `user ? ... : null` guard (no longer needed since the function owns its session check); the line 44 `const user = await getSessionUserDTO()` becomes dead code and is removed along with its import.

No other files reference `dashboardForUser`.

## Global Constraints

- **Service-layer session pattern** — services that need the current user resolve it via `getSessionUserDTO()` and throw `UnauthorizedError` on no session (matches `services/permission-service.ts:14-18`).
- **`'server-only'` directive** — preserved at the top of `services/dashboard-service.ts`.
- **Return type** — stays `Promise<string | null>`. `null` is the "user is signed in but has none of the four dashboard grants" branch (defensive fallback, mapped to `/forbidden` by the caller). The no-session branch is now a throw, not a `null`.
- **No behavior change for signed-in users** — the function still returns the same dashboard path strings in the same priority order (admin > staff > cashier > customer).
- **Commit per task** — one focused commit per task.

---

### Task 1: Refactor `dashboardForUser` to resolve session internally

**Files:**
- Modify: `services/dashboard-service.ts:1-21`

**Interfaces:**
- Consumes: nothing (resolves session via existing `getSessionUserDTO()` from `@/data/auth`).
- Produces: `dashboardForUser(): Promise<string | null>` — no `userId` param. Throws `UnauthorizedError` when no session; returns `null` when signed in but user has no dashboard-grant permission; returns the matched dashboard path otherwise.

- [ ] **Step 1: Read the current file**

Read `services/dashboard-service.ts` end-to-end. Confirm the imports at lines 1-6 and the function signature at line 14.

- [ ] **Step 2: Update imports and function signature**

Replace the entire file body with the new version. Use `Write` to overwrite (the file is small enough that a full rewrite is clearer than chained edits):

```ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/lib/utils/permissions';
import { UnauthorizedError } from '@/lib/errors';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';

/**
 * Pick the right dashboard for the current signed-in user based on their
 * permissions.
 *
 * Resolves the session internally via `getSessionUserDTO()` and throws
 * `UnauthorizedError` if no session exists — matching the pattern in
 * `requirePermission` (services/permission-service.ts) and `requirePageAccess`
 * (services/page-service.ts).
 *
 * Priority (first match wins): admin > staff > cashier > customer.
 * Returns `null` when the user has none of the four access keys (defensive —
 * callers should send that case to /forbidden).
 */
export async function dashboardForUser(): Promise<string | null> {
  const user = await getSessionUserDTO();
  if (!user) {
    throw new UnauthorizedError();
  }
  const perms = await getUserPermissions(user.id);
  if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) return AUTH_DASHBOARDS.ADMIN;
  if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) return AUTH_DASHBOARDS.STAFF;
  if (hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)) return AUTH_DASHBOARDS.CASHIER;
  if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) return AUTH_DASHBOARDS.CUSTOMER;
  return null;
}
```

Note the import order — services come after data/lib, matching the project convention.

- [ ] **Step 3: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: the only error is the now-stale `dashboardForUser(user.id)` call site in `app/(protected)/layout.tsx:62`. That's Task 2's job.

- [ ] **Step 4: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add services/dashboard-service.ts && git commit -m "refactor(services): dashboardForUser resolves session internally"
```

---

### Task 2: Simplify the protected layout (caller + dead code removal)

**Files:**
- Modify: `app/(protected)/layout.tsx:5-7, 44, 62`

**Interfaces:**
- Consumes: `dashboardForUser()` — no parameter (per Task 1). The function owns its own session check, so the layout no longer needs to pre-fetch the user.
- Produces: same `denyRedirect` string the layout uses to redirect.

- [ ] **Step 1: Read the current file**

Read `app/(protected)/layout.tsx` and confirm:
- Line 6: `import { getSessionUserDTO } from '@/data/auth';`
- Line 44: `const user = await getSessionUserDTO();`
- Line 62: `const userDashboard = user ? await dashboardForUser(user.id) : null;`

`user` (line 44) is consumed only by the `dashboardForUser` call at line 62. After this task, both go away.

- [ ] **Step 2: Drop the `getSessionUserDTO` import**

Use `Edit` to remove line 6:

```ts
import { getSessionUserDTO } from '@/data/auth';
```

(leaves the import block on lines 5 and 7-11 intact).

- [ ] **Step 3: Drop the dead `const user` line**

Use `Edit` to remove line 44 (along with the blank line above it, if present, so the file doesn't gain a stray double-blank):

```ts

  // Grab user early so it's available in catch block for NoMatchingPageError handling
  const user = await getSessionUserDTO();

```

Delete the entire block — comment + line + surrounding blank — so the layout reads cleanly.

- [ ] **Step 4: Simplify the call site**

Use `Edit` to change line 62:

```ts
      const userDashboard = user ? await dashboardForUser(user.id) : null;
      denyRedirect = userDashboard ?? FORBIDDEN_PATH;
```

to:

```ts
      const userDashboard = await dashboardForUser();
      denyRedirect = userDashboard ?? FORBIDDEN_PATH;
```

The `user ? ... : null` guard is removed because:
1. `dashboardForUser` now throws `UnauthorizedError` if no session — but we only reach this catch block after `requirePageAccess` succeeded, so a session is guaranteed.
2. `dashboardForUser` still returns `null` for the "user has no dashboard grant" case, which the existing `?? FORBIDDEN_PATH` already handles.

- [ ] **Step 5: Typecheck**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 6: ESLint**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run lint
```

Expected: zero errors.

- [ ] **Step 7: Confirm no dead `user` references remain**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -n "user" "app/(protected)/layout.tsx" | grep -v "^[[:space:]]*\*\|//"
```

Expected: zero hits for a standalone `user` identifier. (The grep excludes comments; the only remaining `user`-ish word should be in the doc-comment "user" prose on lines 17-21 — which is the prose explaining what the gate does, not a code reference. If the grep still finds hits, check that step 4's edit removed the runtime references.)

- [ ] **Step 8: Confirm `dashboardForUser` lives in only one source file**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && grep -rn "dashboardForUser(" services/ app/ lib/ data/ actions/ constants/ 2>/dev/null
```

Expected output (one import + one call, no `.id` argument anywhere):

```
app/(protected)/layout.tsx:5:import { dashboardForUser } from '@/services/dashboard-service';
app/(protected)/layout.tsx:60:      const userDashboard = await dashboardForUser();
services/dashboard-service.ts:14:export async function dashboardForUser(): Promise<string | null> {
```

(Note: line numbers may shift by ~2 lines because we deleted the `const user` block.)

- [ ] **Step 9: Commit**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && git add "app/(protected)/layout.tsx" && git commit -m "refactor(app/protected): call dashboardForUser without userId; drop dead user lookup"
```

---

### Task 3: Run the regression test that exercises the live path

**Files:**
- Read-only: `tests/auth-no-matching-page-fallback.spec.ts`

**Interfaces:**
- Consumes: the running dev server (Playwright hits `/cashier/totally-fake-route` as a signed-in cashier).
- Produces: a passing spec proving the `NoMatchingPageError` branch — which is the *only* path that calls `dashboardForUser` — still resolves the cashier's dashboard.

- [ ] **Step 1: Read the test file**

Read `tests/auth-no-matching-page-fallback.spec.ts`. Confirm it covers the `NoMatchingPageError` fallback by signing in as a cashier and visiting a non-existent protected path.

- [ ] **Step 2: Start the dev server**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npm run dev
```

Run in the background. Wait for the server to report `Ready in` before continuing.

- [ ] **Step 3: Run the regression test**

```bash
cd D:/Github/booking-website/.claude/worktrees/refactor-customer && npx playwright test tests/auth-no-matching-page-fallback.spec.ts
```

Expected: 1 passed. If it fails, the most likely cause is that the new `dashboardForUser()` throws `UnauthorizedError` inside the catch block — meaning the session lookup somehow returned null even though `requirePageAccess` had just succeeded. That should be impossible because both functions resolve the same `getCurrentSession()` (which is `cache()`-wrapped), but if it happens, debug by reading `data/auth.ts:10-12` — the cache key is per-request, so the second call within the same request must reuse the first call's result.

- [ ] **Step 4: Stop the dev server**

Kill the background dev server process before finishing.

- [ ] **Step 5: No commit (verification only)**

This task is verification only — nothing to commit. The two commits from Tasks 1 and 2 are the deliverable.

---

## Self-Review

**1. Spec coverage:**
- "Remove `userId` parameter" — Task 1 Step 2 (signature is `()` not `(userId: string)`).
- "Add `getSessionUserDTO()` + throw inside" — Task 1 Step 2 (the first two lines of the function body match the requested snippet verbatim).
- "Update the caller" — Task 2 Steps 2-4 (drop import, drop dead `const user`, drop `.id` argument and `user ?` guard).
- "Verify nothing broke" — Task 3 (Playwright regression test).

**2. Placeholder scan:**
- No "TBD", "TODO", or "implement later" markers.
- Every code block contains concrete code (no "add appropriate handling").
- Test step in Task 3 Step 3 names a specific test file and expected outcome.

**3. Type consistency:**
- `dashboardForUser(): Promise<string | null>` is the same return type as before — Task 1 Step 2.
- The caller in Task 2 Step 4 still assigns to `userDashboard: string | null` — type unchanged.
- The error class (`UnauthorizedError`) is imported from the same module (`@/lib/errors`) used by the surrounding catch block (`app/(protected)/layout.tsx:10`).
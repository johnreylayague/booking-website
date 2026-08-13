# Role-Aware Auth Layout Redirect Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redirect signed-in users from `/auth/*` pages to their role-specific dashboard (`/admin`, `/staff`, or `/customer`) instead of always `/`.

**Architecture:** Replace `services/auth-service.ts:isSignedIn()` (boolean) with `getAuthState()` returning a discriminated union `{ signedIn: false } | { signedIn: true; dashboard: string }`. The dashboard is derived from the user's permissions via `getUserPermissions()`, priority admin > staff > customer, fallback `/`. `app/(public)/auth/layout.tsx` consumes the union and redirects on the dashboard field.

**Tech Stack:** Next.js 15 server components, `better-auth` session via `getSessionUserDTO()`, React `cache()` for permission lookups, Prisma for `auth_permission`/`userGroup`/`groupRole`/`rolePermission` joins.

## Global Constraints

- All code follows `docs/notes/code-format.md`.
- The session lookup (`getCurrentSession`) and permission lookup (`getUserPermissions`) are already `cache()`-wrapped — re-use them, do not add new queries.
- No automated tests added (project convention: user verifies manually; see `booking-website-manual-testing` memory).
- Final commit per task — atomic, one purpose per commit.
- The customer access permission key is `'customers.access'` (plural), not `'customer.access'`. Use `PERMISSIONS.CUSTOMER_ACCESS` constant, not a string literal.

---

## File Structure

| File | Responsibility | Change |
| ---- | -------------- | ------ |
| `services/auth-service.ts` | Resolves whether a user is signed in and, if so, which role-specific dashboard they should land on. | Replace `isSignedIn()` with `getAuthState()`. |
| `app/(public)/auth/layout.tsx` | Shared layout for `/auth/*` pages; gates the login forms so signed-in users never see them. | Consume `getAuthState()` and `redirect(state.dashboard)`. |

No new files. No other files touched.

---

### Task 1: Add `getAuthState()` to `services/auth-service.ts`

**Files:**
- Modify: `services/auth-service.ts` (entire file)
- No test file (project convention: no automated tests)

**Interfaces:**
- Produces: `export type AuthState = { signedIn: false } | { signedIn: true; dashboard: string }`
- Produces: `export async function getAuthState(): Promise<AuthState>`

**Context for implementer:** The existing file imports `getSessionUserDTO` from `@/data/auth`. You also need `getUserPermissions` from `@/data/permissions-dto`, `hasPermission` from `@/data/dto-helpers`, and `PERMISSIONS` from `@/lib/auth/permissions-seed`. All four paths already exist in the codebase. `hasPermission` accepts a `PermissionString[]` and a `PermissionString` key.

- [ ] **Step 1: Update imports**

Open `services/auth-service.ts`. Replace the import block (currently lines 1–3) with:

```ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
```

- [ ] **Step 2: Replace the file body**

Replace the entire current content (after the imports) with the new `AuthState` type and `getAuthState()` function. The final file should look exactly like this:

```ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

/**
 * Resolves the signed-in user's state, including which role-specific
 * dashboard they should land on.
 *
 * Dashboard priority (first match wins):
 *   admin.access       → /admin
 *   staff.access       → /staff
 *   customers.access   → /customer
 *
 * If the user has none of these (e.g. a permissions-only user with no
 * dashboard access), `dashboard` falls back to `/`.
 *
 * Used by `app/(public)/auth/layout.tsx` to route signed-in users away
 * from login forms to their own dashboard.
 */
export type AuthState =
  | { signedIn: false }
  | { signedIn: true; dashboard: string };

export async function getAuthState(): Promise<AuthState> {
  const user = await getSessionUserDTO();
  if (!user) {
    return { signedIn: false };
  }

  const perms = await getUserPermissions(user.id);

  if (hasPermission(perms, PERMISSIONS.ADMIN_ACCESS)) {
    return { signedIn: true, dashboard: '/admin' };
  }
  if (hasPermission(perms, PERMISSIONS.STAFF_ACCESS)) {
    return { signedIn: true, dashboard: '/staff' };
  }
  if (hasPermission(perms, PERMISSIONS.CUSTOMER_ACCESS)) {
    return { signedIn: true, dashboard: '/customer' };
  }

  return { signedIn: true, dashboard: '/' };
}
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: zero errors. If `PERMISSIONS.ADMIN_ACCESS` / `STAFF_ACCESS` / `CUSTOMER_ACCESS` or `hasPermission` is unresolved, double-check the import paths against `lib/auth/permissions-seed.ts:117-119` and `data/dto-helpers.ts`.

- [ ] **Step 4: Commit**

Run:
```bash
git add services/auth-service.ts
git commit -m "feat(auth): add getAuthState with role-specific dashboard"
```

---

### Task 2: Update `app/(public)/auth/layout.tsx` to consume `getAuthState()`

**Files:**
- Modify: `app/(public)/auth/layout.tsx` (entire file)
- No test file (project convention: no automated tests)

**Interfaces:**
- Consumes: `getAuthState(): Promise<AuthState>` from `@/services/auth-service`

**Context for implementer:** This is the only consumer of `getAuthState()`. The layout already calls `redirect()` and handles `NEXT_REDIRECT` correctly (the throw propagates because the redirect is outside any `try/catch`). The protected layout (`app/(protected)/layout.tsx:61-63`) uses the same pattern — model your code after that.

- [ ] **Step 1: Replace the file content**

Open `app/(public)/auth/layout.tsx`. Replace the entire content with:

```tsx
import { redirect } from 'next/navigation';
import { getAuthState } from '@/services/auth-service';

/**
 * Shared layout for all auth pages under `app/(public)/auth/**`.
 *
 * If the user is already signed in, redirect to their role-specific
 * dashboard (admin → /admin, staff → /staff, customer → /customer,
 * no dashboard permission → /). The middleware (`proxy.ts`)
 * deliberately does not cover `/auth/*`, so this layout is the only
 * line of defense.
 *
 * `redirect()` throws NEXT_REDIRECT — must be called BEFORE the JSX return,
 * exactly like the protected layout's deny redirect.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const state = await getAuthState();
  if (state.signedIn) {
    redirect(state.dashboard);
  }
  return <>{children}</>;
}
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: zero errors. The discriminated union narrowing on `state.signedIn` lets TypeScript know `state.dashboard` is a `string` inside the `if` block.

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: zero new errors.

- [ ] **Step 4: Commit**

Run:
```bash
git add app/(public)/auth/layout.tsx
git commit -m "feat(auth): route signed-in users to role-specific dashboard"
```

---

### Task 3: Verify no stale references to `isSignedIn()`

**Files:**
- Read-only check across the repo

**Context:** Task 1 deleted `isSignedIn()`. If anything still imports it, the type check in Step 2 of Task 2 would have failed — but verify there are no orphan references in comments, docs, or non-TS files that escaped the compiler.

- [ ] **Step 1: Search the repo**

Run:
```bash
grep -rn "isSignedIn" --include="*.ts" --include="*.tsx" --include="*.md" .
```
Expected: zero matches. If any matches remain, update them to use `getAuthState` (or document why the reference is intentional, e.g. a historical changelog entry). The original `isSignedIn()` was only called from `app/(public)/auth/layout.tsx`, so the only place a stale reference could survive is in a markdown doc or comment.

- [ ] **Step 2: Final type check + lint**

Run:
```bash
npx tsc --noEmit && npm run lint
```
Expected: zero errors.

- [ ] **Step 3: No commit unless Step 1 or 2 surfaced a fix**

If everything is clean, do not commit. If a fix was needed in Step 1, commit it as `chore(auth): update stale isSignedIn references`.

---

## Self-Review

1. **Spec coverage:**
   - Replace `isSignedIn()` with `getAuthState()` returning `{ signedIn: false } | { signedIn: true; dashboard: string }` → Task 1.
   - Layout consumes `getAuthState()` and redirects to `state.dashboard` → Task 2.
   - Priority admin > staff > customer, fallback `/` → Task 1 (Steps 2, the order of `if` blocks).
   - Customer uses `customers.access` via `PERMISSIONS.CUSTOMER_ACCESS` → Task 1 (Step 2).
   - `cache()`-wrapped lookups reused → Task 1 (Step 2, no new queries).
   - No automated tests → Global Constraints + per-task "No test file" notes.

2. **Placeholder scan:** No "TBD"/"TODO"/"similar to" patterns. All code blocks contain actual code. The grep command in Task 3 is concrete.

3. **Type consistency:** `getAuthState()` defined in Task 1, consumed in Task 2. `AuthState` discriminated union defined in Task 1, narrowed in Task 2 via `state.signedIn`. All references match.

---

## Verification Strategy (static gates)

- `npx tsc --noEmit` — zero errors.
- `npm run lint` — zero new errors.
- `grep -rn "isSignedIn"` — zero matches.
- Manual flow (user verifies — no automated tests per project convention):
  1. Sign in as admin → visit `/auth/staff/login` → land on `/admin`.
  2. Sign in as staff → visit `/auth/customer` → land on `/staff`.
  3. Sign in as customer → visit `/auth/admin/login` → land on `/customer`.
  4. Sign out → visit `/auth/admin/login` → see login form (no redirect).
  5. Sign in as a user with no dashboard permission → visit `/auth/admin/login` → land on `/`.

## Deviations

(none yet)
# Protected Layout Error Flow Refactor

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `requirePageAccess` and `app/(protected)/layout.tsx` to use a discriminated union result type instead of throwing errors — mirroring the server-action/client-flow pattern from `docs/notes/server-action-client-flow.md`.

**Architecture:** `requirePageAccess` returns `PageAccessResult` (a discriminated union) instead of throwing. The layout narrows on `result.type` using guard-style `if` checks, mapping each branch to a redirect path. The error classes (`UnauthorizedError`, `ForbiddenError`, `NoMatchingPageError`) are removed from the throw contract — they remain usable by other callers that do want to throw.

**Tech Stack:** TypeScript, Next.js App Router, `zod` (for `ActionResult` constants reused from `lib/utils/action-result.ts`)

**Spec:** `docs/notes/server-action-client-flow.md` — same discriminated union + guard-style pattern applied to the layout/page-service boundary.

---

## Global Constraints

- Server-side `instanceof` checks on custom error classes are unreliable across the Next.js boundary; return typed result objects instead.
- The layout must not swallow `redirect()` — it signals via `NEXT_REDIRECT` thrown exception, so `redirect()` calls must live outside `try/catch`.
- `requirePageAccess` is called from `app/(protected)/layout.tsx` only; changing its return signature has no other callers to update.

---

## File Structure

| File | Role |
|---|---|
| `lib/utils/action-result.ts` | Add `NO_MATCHING_PAGE` constant to `ActionResult` |
| `lib/utils/page-access-result.ts` | `PageAccessResult` discriminated union + `PageAccessSuccess` / error branch types |
| `services/page-service.ts` | Refactor `requirePageAccess` to return `PageAccessResult` instead of throwing |
| `app/(protected)/layout.tsx` | Refactor to narrow on `result.type` with guard-style `if` checks |

---

## Task 1: Add `NO_MATCHING_PAGE` to `ActionResult`

**Files:**
- Modify: `lib/utils/action-result.ts`

**Interfaces:**
- Produces: `ActionResult.NO_MATCHING_PAGE` constant

- [ ] **Step 1: Add `NO_MATCHING_PAGE` to `ActionResult`**

In `lib/utils/action-result.ts`, add `NO_MATCHING_PAGE: 'no_matching_page'` to the `ActionResult` object:

```ts
export const ActionResult = {
  SUCCESS: 'success',
  VALIDATION: 'validation',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  NO_MATCHING_PAGE: 'no_matching_page',  // ← add this
  CONFLICT: 'conflict',
  OUT_OF_HOURS: 'out_of_hours',
  UNEXPECTED: 'unexpected',
} as const;
```

- [ ] **Step 2: Commit**

```bash
git add lib/utils/action-result.ts
git commit -m "feat(lib): add NO_MATCHING_PAGE to ActionResult constants"
```

---

## Task 2: Define `PageAccessResult` discriminated union

**Files:**
- Create: `lib/utils/page-access-result.ts`

**Interfaces:**
- Consumes: `ActionResult` from `@/lib/utils/action-result`
- Produces: `PageAccessResult`, `PageAccessSuccess`, `PageAccessUnauthorized`, `PageAccessForbidden`, `PageAccessNoMatchingPage`

- [ ] **Step 1: Create `lib/utils/page-access-result.ts`**

```ts
import { ActionResult } from '@/lib/utils/action-result';
import type { PageNavDTO } from '@/lib/dto/page';
import type { SessionUserDTO } from '@/data/auth';

/**
 * Discriminated union returned by `requirePageAccess`.
 * Mirrors the server-action/client-flow pattern: the caller narrows on `type`.
 *
 * Branches:
 *   - SUCCESS          → page + user + perms returned
 *   - UNAUTHORIZED     → no session; caller redirects to login
 *   - NO_MATCHING_PAGE → known path with no Page row; caller redirects to role dashboard
 *   - FORBIDDEN        → session exists but lacks page permission; caller redirects to /forbidden
 */

export type PageAccessSuccess = {
  type: typeof ActionResult.SUCCESS;
  page: PageNavDTO;
  user: SessionUserDTO;
  perms: string[];
};

export type PageAccessUnauthorized = {
  type: typeof ActionResult.UNAUTHORIZED;
  pathname: string;
};

export type PageAccessForbidden = {
  type: typeof ActionResult.FORBIDDEN;
  message: string;
};

export type PageAccessNoMatchingPage = {
  type: typeof ActionResult.NO_MATCHING_PAGE;
  pathname: string;
  perms: string[];
};

export type PageAccessResult =
  | PageAccessSuccess
  | PageAccessUnauthorized
  | PageAccessForbidden
  | PageAccessNoMatchingPage;
```

- [ ] **Step 2: Commit**

```bash
git add lib/utils/page-access-result.ts
git commit -m "feat(lib): add PageAccessResult discriminated union for requirePageAccess"
```

---

## Task 3: Refactor `requirePageAccess` to return `PageAccessResult`

**Files:**
- Modify: `services/page-service.ts:64-101` (the `requirePageAccess` function body)

**Interfaces:**
- Consumes: `getSessionUserDTO()`, `getUserPermissions()`, `findActivePageByPath()`, `hasPermission()`
- Produces: `PageAccessResult` (never throws)

- [ ] **Step 1: Update the imports in `services/page-service.ts`**

Add `PageAccessResult` to the import from `@/lib/utils/page-access-result`. Remove `UnauthorizedError`, `NoMatchingPageError`, `ForbiddenError` from the `@/lib/errors` import (they are still exported for other callers).

- [ ] **Step 2: Replace the `requirePageAccess` function body**

Replace lines 64–101 with:

```ts
export async function requirePageAccess(
  pathname: string
): Promise<PageAccessResult> {
  // 1. Session check.
  const user = await getSessionUserDTO();
  if (!user) {
    return { type: ActionResult.UNAUTHORIZED, pathname };
  }

  // 2. Permission check — `getUserPermissions` is `cache()`-wrapped.
  const perms = await getUserPermissions(user.id);

  // 3. Page check. Single-row lookup; `pathPattern` is @unique.
  const page = await findActivePageByPath(pathname);
  if (!page) {
    return { type: ActionResult.NO_MATCHING_PAGE, pathname, perms };
  }

  // 4. Capability check. Exact key match on `page.requiredPermissionKey`.
  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey;
    if (!hasPermission(perms, key)) {
      return { type: ActionResult.FORBIDDEN, message: `Missing permission "${key}"` };
    }
  }

  return { type: ActionResult.SUCCESS, page, user, perms };
}
```

- [ ] **Step 3: Commit**

```bash
git add services/page-service.ts
git commit -m "refactor(services): requirePageAccess returns PageAccessResult instead of throwing"
```

---

## Task 4: Refactor `app/(protected)/layout.tsx` to use guard-style narrowing

**Files:**
- Modify: `app/(protected)/layout.tsx:36-84` (the `ProtectedLayout` function body)

**Interfaces:**
- Consumes: `headers()`, `requirePageAccess()`
- Produces: React node (children on success, never returns on redirect)

- [ ] **Step 1: Update imports in `app/(protected)/layout.tsx`**

Replace the error class imports and add `ActionResult`:

```ts
// Remove:
import {
  ForbiddenError,
  NoMatchingPageError,
  UnauthorizedError,
} from '@/lib/errors';

// Add:
import { ActionResult } from '@/lib/utils/action-result';
import type { PageAccessResult } from '@/lib/utils/page-access-result';
```

Also remove `hasPermission` and the auth constants if they are no longer needed after this refactor — verify by checking remaining usages in the file before removing.

- [ ] **Step 2: Replace the try/catch block with guard-style narrowing**

Replace lines 46–75:

```ts
  const result = await requirePageAccess(pathname);

  if (result.type === ActionResult.SUCCESS) {
    // Access granted — render children.
    return <>{children}</>;
  }

  // Access denied — determine redirect target.
  let denyRedirect: string | null = null;

  if (result.type === ActionResult.UNAUTHORIZED) {
    const login = loginRouteFor(result.pathname)!;
    denyRedirect = `${login}?callbackUrl=${encodeURIComponent(result.pathname)}`;
  } else if (result.type === ActionResult.NO_MATCHING_PAGE) {
    // A known path with no Page row — send signed-in users to their role
    // dashboard rather than blindly to /forbidden.
    const { perms } = result;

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
  } else if (result.type === ActionResult.FORBIDDEN) {
    denyRedirect = FORBIDDEN_PATH;
  }

  if (denyRedirect) {
    redirect(denyRedirect);
  }

  return <>{children}</>;
```

- [ ] **Step 3: Verify `hasPermission` and auth constants are still needed**

Check that `hasPermission`, `AUTH_PERMISSIONS`, `AUTH_DASHBOARDS`, and `FORBIDDEN_PATH` are still imported and used. If any are now unused, remove the import.

- [ ] **Step 4: Commit**

```bash
git add app/\(protected\)/layout.tsx
git commit -m "refactor(app/protected): use PageAccessResult discriminated union with guard-style narrowing"
```

---

## Verification

1. **Type check:** `npx tsc --noEmit` — confirm no TypeScript errors.
2. **Build check:** `npm run build` — confirm no build errors.
3. **Manual smoke test:** Start the dev server, visit `/admin/`, `/staff/`, `/customer/` routes with and without a session. Verify:
   - No session → redirect to login with `callbackUrl`
   - Session but no permission → redirect to `/forbidden`
   - Session + permission → page renders without redirect

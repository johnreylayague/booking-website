# Replace Message-String Throws with Status-Code Errors in `requirePageAccess`

## Objective

Replace the brittle `error.message === 'Unauthorized'` string match in `app/(protected)/layout.tsx` with a typed error that carries a numeric HTTP-style status code. The layout then branches on the code instead of parsing a message string. Behavior of the redirect mapping is unchanged.

## Current Behavior

- `services/page-service.ts:63,71,84` throws plain `Error` with one of three messages:
  - `'Unauthorized'` — no session at `page-service.ts:61-64`
  - `'No matching page'` — no `Page` row at `page-service.ts:68-72`
  - `` `Forbidden: missing permission "${key}"` `` — session ok, missing permission at `page-service.ts:80-86`
- `app/(protected)/layout.tsx:42-50` catches and string-compares `error.message`:
  - `'Unauthorized'` → `loginRouteFor(pathname) + ?callbackUrl=...`
  - anything else → `FORBIDDEN_PATH`
- The comment block at `page-service.ts:36-56` documents the throw contract in prose.
- Brittle: renaming a message in the service silently degrades the layout. `page-access-gate-simplify-plan.md:372` already flagged this as a follow-up.

## Approach

Introduce a single `AccessDeniedError` class (mirroring the project's existing `RbacPolicyError` pattern at `lib/auth/rbac-policy.ts:20-25`) with a numeric `status` field. The layout switches on the status code:

| Status | Meaning                                | Layout redirect                  |
| ------ | -------------------------------------- | -------------------------------- |
| `401`  | No session                             | `loginRouteFor(pathname) + ?callbackUrl=...` |
| `403`  | Session ok, missing permission        | `FORBIDDEN_PATH`                 |
| `404`  | No `Page` row for the path             | `FORBIDDEN_PATH` (fail closed)   |

The message string stays on the error for logs (preserves the `missing permission "X"` detail). The plain `'No matching page'` message is replaced with an `AccessDeniedError` whose `status: 404` and message that names the path for log diagnosis.

Why a single class with a `status` field rather than three subclasses: matches the existing `RbacPolicyError` shape, and the layout only needs to distinguish 401 from everything else. Subclasses would add files without changing behavior.

Why HTTP-style numbers: the user said "status code," and the codes map 1:1 to the redirect semantics (401 → login, 403/404 → forbidden). A project-local enum would still need a numeric or string form somewhere, and an HTTP number is the most concrete choice.

The `'Forbidden: missing permission "X"'` message is also thrown by `services/permission-service.ts:20` directly (not via this gate). The layout does not catch it — the file's only catch is around `requirePageAccess`. So this plan does NOT touch `permission-service.ts`. The string duplication called out in `page-access-gate-simplify-plan.md:369` is unchanged.

## Affected Files

| File | Change | Why |
| ---- | ------ | --- |
| `services/page-service.ts` | Add `AccessDeniedError` class; replace 3 `throw new Error(...)` with `throw new AccessDeniedError(...)` carrying a `status`; update the contract comment. | Source of the throw contract that the layout matches on. |
| `app/(protected)/layout.tsx` | Replace `error.message === 'Unauthorized'` string check with `error instanceof AccessDeniedError && error.status === 401`; update the contract comment. | The only consumer of the throw contract. |

## Diffs

### services/page-service.ts

**Full code today** (file `services/page-service.ts:1-89`):

```ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasExactPermission, hasPermission } from '@/data/dto-helpers';
import { can, requirePermission } from '@/services/permission-service';
import { findAllActivePages, findAllPages } from '@/data/page-dto';
import type {
  PageDTO,
  PageNavByPath,
  PageNavDTO,
  PageRbacCapabilities,
} from '@/lib/dto/page';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

/**
 * Page service — auth + business rules.
 *
 * The access gate (`requirePageAccess`), sidebar helper
 * (`getVisiblePagesForUser`), and RBAC capabilities
 * (`getPageRbacCapabilities`) live here. The DTO (`data/page-dto.ts`) is
 * pure data access — no auth, no throws.
 *
 * Permission keys. Keep these in sync with `auth_permission.key`.
 */
const PAGE_KEYS = {
  adminAll: 'pages.*' as PermissionString,
  rbacAll: 'rbac.*' as PermissionString,
} as const;

/**
 * Pure data-access gate. Returns the matched page on success.
 * Throws plain `Error` on deny — the caller (the protected layout) is
 * responsible for the actual HTTP redirect.
 *
 * Throw contract (matched by `app/(protected)/layout.tsx`):
 *   - `'Unauthorized'` → caller redirects to per-prefix login.
 *   - `'No matching page'` → caller redirects to /forbidden.
 *   - `'Forbidden: missing permission "X"'` → caller redirects to /forbidden.
 *
 * Check order (matches the project's "session before permission" pattern):
 *   1. Session check.
 *   2. Page check — exact `pathPattern` match, which is unique
 *      (`prisma/schema.prisma:375`).
 *   3. Permission check via exact key match (`hasExactPermission`).
 *
 * Invariant: callers must pass a pathname under a protected prefix
 * (`/admin/*`, `/staff/*`, `/customer/*`). The gate is only invoked from
 * `app/(protected)/layout.tsx`, which shares its matcher scope with
 * `proxy.ts`. Public paths are not gated.
 */
export async function requirePageAccess(
  pathname: string
): Promise<PageNavDTO> {
  // 1. Session check (the project's "session before permission" pattern).
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }

  // 2. Page check. `pathPattern` is unique (prisma/schema.prisma:375), so an
  //    exact match returns at most one row.
  const pages = await findAllActivePages();
  const page = pages.find((p) => p.pathPattern === pathname);
  if (!page) {
    throw new Error('No matching page');
  }

  // 3. Permission check. Exact key match — `page.requiredPermissionKey` is a
  //    single concrete key, so no wildcard expansion is needed. Calls
  //    `hasExactPermission` directly rather than `can()`, because `can()`
  //    delegates to the wildcard-aware `hasPermission`
  //    (permission-service.ts:33). `getUserPermissions` is cache()-wrapped
  //    and already loaded for the sidebar, so this costs no extra query.
  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey as PermissionString;
    const perms = await getUserPermissions(user.id);
    if (!hasExactPermission(perms, key)) {
      throw new Error(`Forbidden: missing permission "${key}"`);
    }
  }

  return page;
}
```

**What changes:** Define a new `AccessDeniedError` class exported from this module, replace the three `throw new Error(...)` calls with `throw new AccessDeniedError(status, message)`, and update the doc comment to describe the new code contract.

```diff
--- a/services/page-service.ts
+++ b/services/page-service.ts
@@ -14,6 +14,37 @@ import type { PermissionString } from '@/lib/auth/permissions-seed';
 import { PERMISSIONS } from '@/lib/auth/permissions-seed';
 
+/**
+ * Typed error thrown by `requirePageAccess` on deny. Carries an HTTP-style
+ * numeric `status` so the caller (the protected layout) can branch on the
+ * code instead of parsing `message`. The `message` is kept for logs.
+ *
+ * Matches the project's existing custom-error shape (`RbacPolicyError` at
+ * `lib/auth/rbac-policy.ts:20`).
+ */
+export class AccessDeniedError extends Error {
+  constructor(
+    public readonly status: 401 | 403 | 404,
+    message: string
+  ) {
+    super(message);
+    this.name = 'AccessDeniedError';
+  }
+}
+
 /**
  * Page service — auth + business rules.
  *
@@ -41,16 +72,18 @@ const PAGE_KEYS = {
  * Pure data-access gate. Returns the matched page on success.
  * Throws plain `Error` on deny — the caller (the protected layout) is
  * responsible for the actual HTTP redirect.
  *
- * Throw contract (matched by `app/(protected)/layout.tsx`):
- *   - `'Unauthorized'` → caller redirects to per-prefix login.
- *   - `'No matching page'` → caller redirects to /forbidden.
- *   - `'Forbidden: missing permission "X"'` → caller redirects to /forbidden.
+ * Throw contract (matched by `app/(protected)/layout.tsx`):
+ *   - `AccessDeniedError` with `status: 401` → caller redirects to
+ *     per-prefix login.
+ *   - `AccessDeniedError` with `status: 403` → caller redirects to
+ *     /forbidden.
+ *   - `AccessDeniedError` with `status: 404` → caller redirects to
+ *     /forbidden (fail closed on unknown paths).
  *
  * Check order (matches the project's "session before permission" pattern):
  *   1. Session check.
  *   2. Page check — exact `pathPattern` match, which is unique
  *      (`prisma/schema.prisma:375`).
  *   3. Permission check via exact key match (`hasExactPermission`).
  *
  * Invariant: callers must pass a pathname under a protected prefix
  * (`/admin/*`, `/staff/*`, `/customer/*`). The gate is only invoked from
  * `app/(protected)/layout.tsx`, which shares its matcher scope with
  * `proxy.ts`. Public paths are not gated.
  */
 export async function requirePageAccess(
   pathname: string
 ): Promise<PageNavDTO> {
   // 1. Session check (the project's "session before permission" pattern).
   const user = await getSessionUserDTO();
   if (!user) {
-    throw new Error('Unauthorized');
+    throw new AccessDeniedError(401, 'Unauthorized');
   }
 
   // 2. Page check. `pathPattern` is unique (prisma/schema.prisma:375), so an
   //    exact match returns at most one row.
   const pages = await findAllActivePages();
   const page = pages.find((p) => p.pathPattern === pathname);
   if (!page) {
-    throw new Error('No matching page');
+    throw new AccessDeniedError(404, `No matching page: ${pathname}`);
   }
 
   // 3. Permission check. Exact key match — `page.requiredPermissionKey` is a
   //    single concrete key, so no wildcard expansion is needed. Calls
   //    `hasExactPermission` directly rather than `can()`, because `can()`
   //    delegates to the wildcard-aware `hasPermission`
   //    (permission-service.ts:33). `getUserPermissions` is cache()-wrapped
   //    and already loaded for the sidebar, so this costs no extra query.
   if (page.requiredPermissionKey) {
     const key = page.requiredPermissionKey as PermissionString;
     const perms = await getUserPermissions(user.id);
     if (!hasExactPermission(perms, key)) {
-      throw new Error(`Forbidden: missing permission "${key}"`);
+      throw new AccessDeniedError(403, `Forbidden: missing permission "${key}"`);
     }
   }
 
   return page;
 }
```

### app/(protected)/layout.tsx

**Full code today** (file `app/(protected)/layout.tsx:1-57`):

```tsx
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { requirePageAccess } from '@/services/page-service';

/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`, which:
 *   1. checks the session,
 *   2. finds the Page row for that exact pathname,
 *   3. checks the user has that page's required permission,
 *   4. throws a plain `Error` on deny.
 *
 * This layout owns the HTTP outcome — it maps that throw contract to a real
 * redirect:
 *   - `'Unauthorized'`     → per-prefix login route, with `callbackUrl`.
 *   - `'No matching page'` → /forbidden (fail closed on unknown paths).
 *   - `'Forbidden: …'`     → /forbidden.
 *
 * The sublayouts (admin, staff, customer) handle chrome (sidebar, navbar).
 *
 * Invariant: `proxy.ts` always sets `x-pathname` for any request the protected
 * layout processes (both share the same matcher scope), so the header is
 * guaranteed present.
 */
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const h = await headers();
  const pathname = h.get('x-pathname')!;

  // `redirect()` signals by throwing NEXT_REDIRECT, so it must be called
  // OUTSIDE the try block — inside, this catch would swallow the navigation.
  // Record the destination here, redirect after.
  let denyRedirect: string | null = null;
  try {
    await requirePageAccess(pathname);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'Unauthorized') {
      const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
      denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
    } else {
      denyRedirect = FORBIDDEN_PATH;
    }
  }

  if (denyRedirect) {
    redirect(denyRedirect);
  }

  return <>{children}</>;
}
```

**What changes:** Import the new `AccessDeniedError` class, replace the `error.message === 'Unauthorized'` string check with `error instanceof AccessDeniedError && error.status === 401`, and update the doc comment to describe the new code contract.

```diff
--- a/app/(protected)/layout.tsx
+++ b/app/(protected)/layout.tsx
@@ -1,7 +1,10 @@
 import { headers } from 'next/headers';
 import { redirect } from 'next/navigation';
 import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
-import { requirePageAccess } from '@/services/page-service';
+import {
+  AccessDeniedError,
+  requirePageAccess,
+} from '@/services/page-service';
 
 /**
  * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
  *
  * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
  * runs `requirePageAccess(pathname)`, which:
  *   1. checks the session,
  *   2. finds the Page row for that exact pathname,
  *   3. checks the user has that page's required permission,
- *   4. throws a plain `Error` on deny.
+ *   4. throws an `AccessDeniedError` on deny.
  *
  * This layout owns the HTTP outcome — it maps that throw contract to a real
  * redirect:
- *   - `'Unauthorized'`     → per-prefix login route, with `callbackUrl`.
- *   - `'No matching page'` → /forbidden (fail closed on unknown paths).
- *   - `'Forbidden: …'`     → /forbidden.
+ *   - `status: 401` → per-prefix login route, with `callbackUrl`.
+ *   - `status: 403` → /forbidden.
+ *   - `status: 404` → /forbidden (fail closed on unknown paths).
  *
  * The sublayouts (admin, staff, customer) handle chrome (sidebar, navbar).
  *
  * Invariant: `proxy.ts` always sets `x-pathname` for any request the protected
  * layout processes (both share the same matcher scope), so the header is
  * guaranteed present.
  */
 export default async function ProtectedLayout({
@@ -39,10 +42,13 @@ export default async function ProtectedLayout({
   let denyRedirect: string | null = null;
   try {
     await requirePageAccess(pathname);
   } catch (error) {
-    const message = error instanceof Error ? error.message : '';
-    if (message === 'Unauthorized') {
+    if (error instanceof AccessDeniedError && error.status === 401) {
       const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
       denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
     } else {
       denyRedirect = FORBIDDEN_PATH;
     }
   }
 
   if (denyRedirect) {
     redirect(denyRedirect);
   }
 
   return <>{children}</>;
 }
```

## Steps

- [ ] 1. In `services/page-service.ts`, add the `AccessDeniedError` class and switch the three throws in `requirePageAccess` to use it. Update the contract comment.
- [ ] 2. In `app/(protected)/layout.tsx`, import `AccessDeniedError` and switch the catch to branch on `error.status === 401`. Update the contract comment.
- [ ] 3. Run `npx tsc --noEmit` (or `npm run lint` if it includes typecheck) and the Next.js dev server MCP error gate.

## Risks

- **Other callers of `requirePageAccess`.** Confirmed via Grep: only `app/(protected)/layout.tsx` invokes `requirePageAccess`. No other code path consumes the throw contract, so the message-string consumers are limited to these two files.
- **Missed message-string consumers.** `services/permission-service.ts:16,20` and `services/booking-service.ts:179` also throw `Error('Unauthorized')` and `Error('Forbidden: missing permission "X"')`. The layout's `catch` only wraps `requirePageAccess`, so those throws are not caught here. Behavior is unchanged.
- **Type widening on `status`.** Constraining the literal to `401 | 403 | 404` is a deliberate contract; the layout's `=== 401` check is safe, and the `else` branch handles the rest. A future addition of, say, `410` would update both files.
- **New directory noise.** No new file — `AccessDeniedError` lives next to its thrower in `services/page-service.ts`, matching the `RbacPolicyError` precedent.

## Verification Strategy

Static checks only (per skill rules):

- `npx tsc --noEmit` — confirms the new class compiles, the literal-union `status` is honored, and the layout's `instanceof` narrowing works.
- `npm run lint` — no rule should flag the class shape.
- Next.js MCP error gate: `nextjs_index` → `nextjs_call get_errors` — confirms the dev server picks up the new shape without runtime errors.
- Spot-check the static output: `error.status === 401` narrows correctly inside the `instanceof` block.

Behavioral verification (the user's responsibility, not gated): three URLs — one publicly logged-in user, one without a matching `Page` row, one without the required permission — and confirm the redirect destinations are unchanged.

## Deviations

(empty until implementation begins)

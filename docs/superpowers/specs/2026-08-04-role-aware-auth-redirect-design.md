# Role-Aware Auth Layout Redirect

## Objective

When a signed-in user visits any `/auth/*` page (e.g. opened in a stale tab, followed from a bookmark, or typo'd), redirect them to their own role-specific dashboard instead of the generic `/` home page. The three user types — admin, staff, customer — each have their own dashboard (`/admin`, `/staff`, `/customer`).

## Current Behavior

`app/(public)/auth/layout.tsx:21-22` always redirects signed-in users to `/`:

```ts
if (signedIn) {
  redirect('/');
}
```

`services/auth-service.ts:15-18` exposes only a boolean (`isSignedIn()`) — no role or dashboard info — so the layout has no way to route per role without re-deriving the session itself.

## Approach

Replace `isSignedIn()` with `getAuthState()`, a discriminated union that carries the user's dashboard path. The layout consumes it directly. No other files change.

The dashboard is derived from the user's permissions, which are already the source of truth for protected-route access in this codebase. Permission priority: **admin > staff > customer**. The first matching permission wins. If none match, the user has no dashboard access and is sent to `/` (current behavior, preserves the existing fallback).

The session lookup is wrapped in `cache()` via `getCurrentSession()` (data/auth.ts:10), and `getUserPermissions()` is also `cache()`-wrapped (data/permissions-dto.ts:16), so multiple callers in the same request cost one DB query each.

## Affected Files

| File | Change |
| ---- | ------ |
| `services/auth-service.ts` | Replace `isSignedIn()` with `getAuthState()` returning `{ signedIn: false } \| { signedIn: true; dashboard: string }`. |
| `app/(public)/auth/layout.tsx` | Consume `getAuthState()` and `redirect(state.dashboard)`. Update the JSDoc comment to reflect role-aware routing. |

## Design

### `services/auth-service.ts`

```ts
import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';

export type AuthState =
  | { signedIn: false }
  | { signedIn: true; dashboard: string };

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
 */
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

### `app/(public)/auth/layout.tsx`

```ts
import { redirect } from 'next/navigation';
import { getAuthState } from '@/services/auth-service';

/**
 * Shared layout for all auth pages under `app/(public)/auth/**`.
 *
 * If the user is already signed in, redirect to their role-specific
 * dashboard (admin → /admin, staff → /staff, customer → /customer).
 * The middleware (`proxy.ts`) deliberately does not cover `/auth/*`,
 * so this layout is the only line of defense.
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

## Out of Scope

- Login forms (`admin-login-form.tsx`, `staff-login-form.tsx`, `customer-login-form.tsx`) — they already hard-code their post-login redirect to their own dashboard, so no change is needed here.
- The protected layout — already does per-prefix role gating via `requirePageAccess`. Unaffected.
- The proxy/middleware — does not touch `/auth/*`. Unaffected.
- The login server action — unaffected.

## Risks

- **Super-admin users** have both `admin.access` and `staff.access`. The priority order sends them to `/admin`. This matches the "highest-privileged dashboard" convention and is the user's approved choice.
- **`customers.access` permission key** — note the plural form (resource: 'customers'). The constant `PERMISSIONS.CUSTOMER_ACCESS` is the correct typed key. The constant name is singular but the value is `'customers.access'` — verified at `lib/auth/permissions-seed.ts:32, 119, 176`.
- **No dashboard permission** — falls back to `/`, matching the current behavior for users without dashboard access.

## Verification Strategy

- Type check: `tsc --noEmit` must pass.
- Lint: `npm run lint` must pass.
- Manual flow (the user verifies behavior — no automated tests per project convention):
  1. Sign in as admin → visit `/auth/staff/login` → expect redirect to `/admin`.
  2. Sign in as staff → visit `/auth/customer` → expect redirect to `/staff`.
  3. Sign in as customer → visit `/auth/admin/login` → expect redirect to `/customer`.
  4. Sign out → visit `/auth/admin/login` → expect to see the login form (no redirect).
  5. Sign in as a user with no dashboard permission → visit `/auth/admin/login` → expect redirect to `/` (current fallback).

## Deviations

(none yet)
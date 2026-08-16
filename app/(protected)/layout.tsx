import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { requirePageAccess } from '@/services/page-service';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/lib/utils/permissions';
import { getSessionUserDTO } from '@/data/auth';
import {
  ForbiddenError,
  NoMatchingPageError,
  UnauthorizedError,
} from '@/lib/errors';

/**
 * Pick the right dashboard for a signed-in user based on their permissions.
 * Priority (first match wins): admin > staff > cashier > customer.
 * Returns null when the user has none of the four access keys (defensive —
 * callers should send that case to /forbidden).
 */
async function dashboardForUser(userId: string): Promise<string | null> {
  const perms = await getUserPermissions(userId);
  if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) return AUTH_DASHBOARDS.ADMIN;
  if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) return AUTH_DASHBOARDS.STAFF;
  if (hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)) return AUTH_DASHBOARDS.CASHIER;
  if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) return AUTH_DASHBOARDS.CUSTOMER;
  return null;
}

/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`, which:
 *   1. checks the session,
 *   2. finds the ACTIVE Page row for that exact pathname,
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

  // Grab user early so it's available in catch block for NoMatchingPageError handling
  const user = await getSessionUserDTO();

  // `redirect()` signals by throwing NEXT_REDIRECT, so it must be called
  // OUTSIDE the try block — inside, this catch would swallow the navigation.
  // Record the destination here, redirect after.
  let denyRedirect: string | null = null;
  try {
    await requirePageAccess(pathname);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      const login = loginRouteFor(pathname)!;
      denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
    } else if (error instanceof NoMatchingPageError) {
      // A known-case path that is not in the page table but should still work
      // (e.g. /auth/admin/login — that's in (public) so never reaches this
      // layout, but the fallback is kept defensive). Send signed-in users to
      // THEIR role dashboard — not blindly to /admin, which would only deny
      // non-admin users and land on /forbidden anyway.
      denyRedirect = user
        ? ((await dashboardForUser(user.id)) ?? FORBIDDEN_PATH)
        : FORBIDDEN_PATH;
    } else if (error instanceof ForbiddenError) {
      denyRedirect = FORBIDDEN_PATH;
    } else {
      throw error;
    }
  }

  if (denyRedirect) {
    redirect(denyRedirect);
  }

  return <>{children}</>;
}

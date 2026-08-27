import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { requirePageAccess } from '@/services/page-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';
import { hasPermission } from '@/utils/permissions';
import { ActionResult } from '@/utils/action-result';
/**
 * Single shared layout for all protected sections (/admin/**, /staff/**, /customer/**).
 *
 * Reads the URL pathname (injected by proxy.ts as the `x-pathname` header) and
 * runs `requirePageAccess(pathname)`, which:
 *   1. checks the session,
 *   2. finds the ACTIVE Page row for that exact pathname,
 *   3. checks the user has that page's required permission,
 *   4. returns a PageAccessResult discriminated union.
 *
 * This layout owns the HTTP outcome — it maps the result to a real redirect:
 *   - `'unauthorized'`        → per-prefix login route, with `callbackUrl`.
 *   - `'no_matching_page'`    → role dashboard (ADMIN/STAFF/CASHIER/CUSTOMER), or /forbidden as fallback.
 *   - `'forbidden'`           → /forbidden.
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
  // `redirect()` throws NEXT_REDIRECT, so denyRedirect is set first, then
  // redirect() is called after the switch — matching the pattern above.
  const result = await requirePageAccess(pathname);

  if (result.type === ActionResult.SUCCESS) {
    // Access granted — render children.
    return <>{children}</>;
  }

  // Access denied — determine redirect target.
  let denyRedirect: string | null = null;

  if (result.type === ActionResult.UNAUTHORIZED) {
    const login = loginRouteFor(pathname) ?? FORBIDDEN_PATH;
    denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
  } else if (result.type === ActionResult.NO_MATCHING_PAGE) {
    // A known path with no Page row — send signed-in users to their role
    // dashboard rather than blindly to /forbidden.
    const perms = result.data.perms;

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
  } else {
    // Unexpected result — fail closed: don't render children on an unknown outcome.
    denyRedirect = FORBIDDEN_PATH;
  }

  if (denyRedirect) {
    redirect(denyRedirect);
  }

  return <>{children}</>;
}

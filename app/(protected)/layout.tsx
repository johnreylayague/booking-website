import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { requirePageAccess } from '@/services/page-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';
import { hasPermission } from '@/lib/utils/permissions';
import {
  ForbiddenError,
  NoMatchingPageError,
  UnauthorizedError,
} from '@/lib/errors';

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
  // `redirect()` signals by throwing NEXT_REDIRECT, so it must be called
  // OUTSIDE the try block — inside, this catch would swallow the navigation.
  // Record the destination here, redirect after.
  let denyRedirect: string | null = null;
  let perms: string[] = [];
  try {
    const result = await requirePageAccess(pathname);
    perms = result.perms;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      const login = loginRouteFor(pathname)!;
      denyRedirect = `${login}?callbackUrl=${encodeURIComponent(pathname)}`;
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

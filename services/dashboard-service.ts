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
  if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) {
    return AUTH_DASHBOARDS.ADMIN;
  }
  if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) {
    return AUTH_DASHBOARDS.STAFF;
  }
  if (hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)) {
    return AUTH_DASHBOARDS.CASHIER;
  }
  if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) {
    return AUTH_DASHBOARDS.CUSTOMER;
  }
  return null;
}

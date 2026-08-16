import 'server-only';

import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/lib/utils/permissions';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';

/**
 * Pick the right dashboard for a signed-in user based on their permissions.
 * Priority (first match wins): admin > staff > cashier > customer.
 * Returns null when the user has none of the four access keys (defensive —
 * callers should send that case to /forbidden).
 */
export async function dashboardForUser(userId: string): Promise<string | null> {
  const perms = await getUserPermissions(userId);
  if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) return AUTH_DASHBOARDS.ADMIN;
  if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) return AUTH_DASHBOARDS.STAFF;
  if (hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)) return AUTH_DASHBOARDS.CASHIER;
  if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) return AUTH_DASHBOARDS.CUSTOMER;
  return null;
}

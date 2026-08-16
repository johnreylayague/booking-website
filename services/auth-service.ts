import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/lib/utils/permissions';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';

/**
 * Resolves the signed-in user's state, including which role-specific
 * dashboard they should land on.
 *
 * Dashboard priority (first match wins):
 *   admin.access       → /admin
 *   staff.access       → /staff
 *   customers.access   → /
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

  if (hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)) {
    return { signedIn: true, dashboard: AUTH_DASHBOARDS.ADMIN };
  }
  if (hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)) {
    return { signedIn: true, dashboard: AUTH_DASHBOARDS.STAFF };
  }
  if (hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)) {
    return { signedIn: true, dashboard: AUTH_DASHBOARDS.CUSTOMER };
  }

  return { signedIn: true, dashboard: AUTH_DASHBOARDS.CUSTOMER };
}

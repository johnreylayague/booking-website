import { getCurrentSession } from '@/data/auth';
import { can } from './permissions';
import { redirect } from 'next/navigation';
import { PERMISSIONS } from './permissions-seed';
import type { PermissionString } from './permissions-seed';
import { FORBIDDEN_PATH } from '@/constants/routes';

/**
 * Get current session user. Redirects to /auth/login if not authenticated.
 *
 * NOTE: The generic `/auth/login` redirect remains because `requireAuth` is
 * called from server actions that have no path-prefix context. Per-prefix
 * route gates (e.g. `app/(protected)/layout.tsx`) use `loginRouteFor()`
 * from `@/constants/routes` instead.
 */
export async function requireAuth() {
  const session = await getCurrentSession();
  if (!session?.user) {
    redirect('/auth/login');
  }
  return session;
}

/**
 * Require a specific permission. Redirects to /forbidden if denied.
 * Use this in server actions and page components.
 */
export async function requirePermission(perm: PermissionString) {
  const session = await requireAuth();
  const allowed = await can(session.user.id, perm);
  if (!allowed) {
    redirect(FORBIDDEN_PATH);
  }
  return session;
}

/**
 * Require admin access (admin.access permission).
 * Convenience wrapper — use PERMISSIONS.ADMIN_ACCESS for type safety.
 */
export async function requireAdmin() {
  return requirePermission(PERMISSIONS.ADMIN_ACCESS);
}

/**
 * Require staff access (staff.access permission).
 * Convenience wrapper — use PERMISSIONS.STAFF_ACCESS for type safety.
 */
export async function requireStaff() {
  return requirePermission(PERMISSIONS.STAFF_ACCESS);
}

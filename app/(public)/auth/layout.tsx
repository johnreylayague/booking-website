import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSessionUserDTO } from '@/services/page-service';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/utils/permissions';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { AUTH_DASHBOARDS } from '@/constants/auth-dashboards';
import { PROTECTED_PREFIXES } from '@/constants/routes';

/**
 * Shared layout for all auth pages under `app/(public)/auth/**`.
 *
 * Signed-in users are only redirected away from auth routes matching
 * their own role:
 *   - Admin with admin.access visiting /auth/admin  → /admin
 *   - Staff with staff.access visiting /auth/staff    → /staff
 *   - Customer with customers.access visiting /auth/customer → /
 *
 * Admins/staff without customers.access can still reach /auth/customer
 * to sign in as a customer if needed.
 *
 * The middleware (`proxy.ts`) sets `x-pathname` for all routes including `/auth/*`,
 * so this layout can read the current pathname to gate auth pages.
 *
 * `redirect()` throws NEXT_REDIRECT — must be called BEFORE the JSX return.
 */

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUserDTO();
  if (!user) return <>{children}</>;

  const headersList = await headers();
  const pathname = headersList.get('x-pathname') ?? '';

  const perms = await getUserPermissions(user.id);

  if (
    pathname.startsWith(`/auth${PROTECTED_PREFIXES.ADMIN}`) &&
    hasPermission(perms, AUTH_PERMISSIONS.ADMIN_ACCESS)
  ) {
    redirect(AUTH_DASHBOARDS.ADMIN);
  }
  if (
    pathname.startsWith(`/auth${PROTECTED_PREFIXES.STAFF}`) &&
    hasPermission(perms, AUTH_PERMISSIONS.STAFF_ACCESS)
  ) {
    redirect(AUTH_DASHBOARDS.STAFF);
  }
  if (
    pathname.startsWith(`/auth${PROTECTED_PREFIXES.CASHIER}`) &&
    hasPermission(perms, AUTH_PERMISSIONS.CASHIER_ACCESS)
  ) {
    redirect(AUTH_DASHBOARDS.CASHIER);
  }
  if (
    pathname.startsWith(`/auth${PROTECTED_PREFIXES.CUSTOMER}`) &&
    hasPermission(perms, AUTH_PERMISSIONS.CUSTOMER_ACCESS)
  ) {
    redirect(AUTH_DASHBOARDS.CUSTOMER);
  }

  return <>{children}</>;
}

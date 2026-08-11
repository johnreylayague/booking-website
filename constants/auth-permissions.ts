import type { PermissionString } from '@/lib/auth/permissions-seed';

/**
 * Auth access permissions used by getAuthState() in auth-service.ts.
 * Single source of truth for role-access checks.
 */
export const AUTH_PERMISSIONS = {
  ADMIN_ACCESS: 'admin.access' as PermissionString,
  STAFF_ACCESS: 'staff.access' as PermissionString,
  CASHIER_ACCESS: 'cashier.access' as PermissionString,
  CUSTOMER_ACCESS: 'customers.access' as PermissionString,
} as const;

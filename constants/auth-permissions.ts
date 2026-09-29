/**
 * Auth access permissions used by getAuthState() in auth-service.ts.
 * Single source of truth for role-access checks.
 */
export const AUTH_PERMISSIONS = {
  ADMIN_ACCESS: 'admin.access' ,
  STAFF_ACCESS: 'staff.access' ,
  CASHIER_ACCESS: 'cashier.access' ,
  CUSTOMER_ACCESS: 'customers.access' ,
} as const;

export type PortalRole = 'admin' | 'cashier' | 'customer' | 'staff';

export const PORTAL_ACCESS_PERMISSIONS: Record<PortalRole, string> = {
  admin: AUTH_PERMISSIONS.ADMIN_ACCESS,
  cashier: AUTH_PERMISSIONS.CASHIER_ACCESS,
  customer: AUTH_PERMISSIONS.CUSTOMER_ACCESS,
  staff: AUTH_PERMISSIONS.STAFF_ACCESS,
} as const;

export const PORTAL_LABELS: Record<PortalRole, string> = {
  admin: 'admin',
  cashier: 'cashier',
  customer: 'customer',
  staff: 'staff',
} as const;


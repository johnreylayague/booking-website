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

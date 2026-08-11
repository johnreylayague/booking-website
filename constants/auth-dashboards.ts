/**
 * Dashboard redirect paths resolved by user role in auth-service.ts.
 * Single source of truth for the dashboard strings used in getAuthState().
 */
export const AUTH_DASHBOARDS = {
  ADMIN: '/admin',
  STAFF: '/staff',
  CASHIER: '/cashier',
  CUSTOMER: '/',
} as const;

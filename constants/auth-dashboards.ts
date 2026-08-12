/**
 * Dashboard redirect paths resolved by user role in auth-service.ts.
 * Single source of truth for the dashboard strings used in getAuthState().
 */
export const AUTH_DASHBOARDS = {
  ADMIN: '/admin',
  STAFF: '/staff',
  // Cashier has no top-level home page — the /cashier Page row was removed
  // in prisma/seed.ts:215-218 ("replaced by direct entry to POS"). Point
  // the dashboard constant at the POS Page row so the public auth layout's
  // signed-in auto-redirect targets a real, gateable path.
  CASHIER: '/cashier/pos',
  CUSTOMER: '/',
} as const;

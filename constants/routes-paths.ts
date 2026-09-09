/**
 * Full-path constants used by server actions (revalidatePath, redirect)
 * and admin error pages. Keep in sync with the `(protected)` route
 * group and the `(public)/auth` route group. PROTECTED_PREFIXES and
 * LOGIN_ROUTES in `constants/routes.ts` are the *prefix* counterparts
 * — use those for membership checks, use this file for full paths.
 */

export const ROUTES = {
  // Admin section
  ADMIN_COURTS: '/admin/courts',
  ADMIN_OPERATING_HOURS: '/admin/operating-hours',
  ADMIN_VENUES: '/admin/venues',
  ADMIN_SPORT_TYPES: '/admin/sport-types',
  ADMIN_RBAC: '/admin/rbac',
  ADMIN_PAGES: '/admin/pages',

  // Cashier section
  CASHIER_POS: '/cashier/pos',
  CASHIER_BOOKINGS: '/cashier/bookings',

  // Customer section
  CUSTOMER_HOME: '/customer',
  CUSTOMER_BOOKINGS: '/customer/bookings',
  CUSTOMER_PROFILE: '/customer/profile',

  // Auth
  AUTH_LOGIN: '/auth/login',
  AUTH_ADMIN_LOGIN: '/auth/admin/login',

  // Errors
  FORBIDDEN: '/forbidden',

  // Reviews
  REVIEW_COMMENT_MAX_LENGTH: 1000,
} as const;

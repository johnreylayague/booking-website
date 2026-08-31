/**
 * Runtime permission constants — used by services, server actions, and layouts.
 *
 * - `PERMISSIONS` — typed constant object covering all known permission keys.
 * - `PermissionConstant` — union of every value in `PERMISSIONS`.
 *
 * To add a new permission: edit `prisma/seed.ts` (add to `PERMISSION_DEFINITIONS`
 * + any role grants in `ROLE_PERMISSION_KEYS`) and add a typed constant here.
 * (No typed key contract — runtime checks use plain `string`.)
 */

/**
 * Typed permission constants — use these instead of string literals.
 * Eliminates typos and provides autocomplete.
 *
 * @example
 * requireActionPermission(PERMISSIONS.USERS_DELETE)
 * hasPermission(perms, PERMISSIONS.BOOKINGS_VIEW)
 */
export const PERMISSIONS = {
  USERS_VIEW: 'users.view',
  USERS_CREATE: 'users.create',
  USERS_UPDATE: 'users.update',
  USERS_DELETE: 'users.delete',
  USERS_ALL: 'users.*',

  BOOKINGS_VIEW: 'bookings.view',
  BOOKINGS_CREATE: 'bookings.create',
  BOOKINGS_UPDATE: 'bookings.update',
  BOOKINGS_DELETE: 'bookings.delete',
  BOOKINGS_ALL: 'bookings.*',

  AVAILABILITY_VIEW: 'availability.view',
  AVAILABILITY_UPDATE: 'availability.update',
  AVAILABILITY_ALL: 'availability.*',

  REPORTS_VIEW: 'reports.view',

  SETTINGS_VIEW: 'settings.view',
  SETTINGS_UPDATE: 'settings.update',
  SETTINGS_ALL: 'settings.*',

  REVIEWS_VIEW: 'reviews.view',
  REVIEWS_CREATE: 'reviews.create',
  REVIEWS_ALL: 'reviews.*',

  CUSTOMERS_VIEW: 'customers.view',

  PROFILE_VIEW: 'profile.view',
  PROFILE_UPDATE: 'profile.update',

  ADMIN_ACCESS: 'admin.access',
  STAFF_ACCESS: 'staff.access',
  CASHIER_ACCESS: 'cashier.access',
  CUSTOMER_ACCESS: 'customers.access',

  RBAC_VIEW: 'rbac.view',
  RBAC_CREATE: 'rbac.create',
  RBAC_UPDATE: 'rbac.update',
  RBAC_DELETE: 'rbac.delete',
  RBAC_ALL: 'rbac.*',

  PAGES_COURTS: 'pages.courts',
  PAGES_BOOKINGS: 'pages.bookings',
  PAGES_AVAILABILITY: 'pages.availability',
  PAGES_RBAC: 'pages.rbac',
  PAGES_VENUES: 'pages.venues',
  PAGES_SPORT_TYPES: 'pages.sport-types',
  PAGES_ALL: 'pages.*',
  PAGES_HOME: 'pages.home',
  PAGES_ADMIN_NAMESPACE: 'pages.admin.',
  PAGES_ADMIN: 'pages.admin',
  PAGES_ADMIN_VENUES: 'pages.admin.venues',
  PAGES_ADMIN_SPORT_TYPES: 'pages.admin.sport-types',
  PAGES_ADMIN_OPERATING_HOURS: 'pages.admin.operating-hours',
  PAGES_ADMIN_AVAILABILITY: 'pages.admin.availability',
  PAGES_ADMIN_BOOKINGS: 'pages.admin.bookings',
  PAGES_ADMIN_COURTS: 'pages.admin.courts',
  PAGES_ADMIN_PAGES: 'pages.admin.pages',
  PAGES_ADMIN_RBAC: 'pages.admin.rbac',
  PAGES_CUSTOMER_NAMESPACE: 'pages.customer.',
  PAGES_CUSTOMER: 'pages.customer',
  PAGES_CUSTOMER_DASHBOARD: 'pages.customer.dashboard',
  PAGES_CUSTOMER_PROFILE: 'pages.customer.profile',
  PAGES_CUSTOMER_BOOKINGS: 'pages.customer.bookings',
  PAGES_CUSTOMER_CHECKOUT: 'pages.customer.checkout',
  PAGES_STAFF_NAMESPACE: 'pages.staff.',
  PAGES_STAFF: 'pages.staff',
  PAGES_STAFF_DASHBOARD: 'pages.staff.dashboard',
  PAGES_CASHIER_NAMESPACE: 'pages.cashier.',
  PAGES_CASHIER_DASHBOARD: 'pages.cashier.dashboard',
  PAGES_CASHIER_POS: 'pages.cashier.pos',
  PAGES_CASHIER_BOOKINGS: 'pages.cashier.bookings',
  PAGES_CASHIER_REVENUE: 'pages.cashier.revenue',
} as const;

export type PermissionConstant = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Runtime permission constants — used by services, server actions, and layouts.
 *
 * - `PERMISSIONS` — typed constant object covering all known permission keys.
 * - `PermissionString` — hand-written literal union of all 52 permission keys
 *   currently in the DB (snapshot from `prisma/seed.ts`).
 * - `PermissionConstant` — union of every value in `PERMISSIONS`.
 *
 * To add a new permission: edit `prisma/seed.ts` (add to `PERMISSION_DEFINITIONS`
 * + any role grants in `ROLE_PERMISSION_KEYS`), add a typed constant here,
 * AND extend the `PermissionString` literal union above.
 */

/**
 * Typed permission string, e.g. "users.delete"
 * Hand-written snapshot of the 52 permission keys seeded by `prisma/seed.ts`.
 * When adding a new permission: edit the seed array AND extend this union
 * AND add a matching typed constant in `PERMISSIONS`.
 */
export type PermissionString =
  // users
  | 'users.view' | 'users.create' | 'users.update' | 'users.delete' | 'users.*'
  // bookings
  | 'bookings.view' | 'bookings.create' | 'bookings.update' | 'bookings.delete' | 'bookings.*'
  // availability
  | 'availability.view' | 'availability.update' | 'availability.*'
  // reports
  | 'reports.view'
  // settings
  | 'settings.view' | 'settings.update' | 'settings.*'
  // reviews
  | 'reviews.view' | 'reviews.create' | 'reviews.*'
  // customers
  | 'customers.view' | 'customers.access'
  // profile
  | 'profile.view' | 'profile.update'
  // access
  | 'admin.access' | 'staff.access' | 'cashier.access'
  // rbac
  | 'rbac.view' | 'rbac.create' | 'rbac.update' | 'rbac.delete' | 'rbac.*'
  // pages (top-level)
  | 'pages.courts' | 'pages.bookings' | 'pages.availability' | 'pages.rbac'
  | 'pages.venues' | 'pages.sport-types' | 'pages.*'
  // pages (per-route, including level-2 wildcards)
  | 'pages.home' | 'pages.admin' | 'pages.admin.*'
  | 'pages.admin.availability' | 'pages.admin.bookings' | 'pages.admin.courts'
  | 'pages.admin.pages' | 'pages.admin.rbac'
  | 'pages.customer' | 'pages.customer.*'
  | 'pages.customer.bookings' | 'pages.customer.checkout'
  | 'pages.staff';

/**
 * Typed permission constants — use these instead of string literals.
 * Eliminates typos and provides autocomplete.
 *
 * @example
 * requireActionPermission(PERMISSIONS.USERS_DELETE)
 * hasPermission(perms, PERMISSIONS.BOOKINGS_VIEW)
 */
export const PERMISSIONS = {
  USERS_VIEW: 'users.view' as PermissionString,
  USERS_CREATE: 'users.create' as PermissionString,
  USERS_UPDATE: 'users.update' as PermissionString,
  USERS_DELETE: 'users.delete' as PermissionString,
  USERS_ALL: 'users.*' as PermissionString,

  BOOKINGS_VIEW: 'bookings.view' as PermissionString,
  BOOKINGS_CREATE: 'bookings.create' as PermissionString,
  BOOKINGS_UPDATE: 'bookings.update' as PermissionString,
  BOOKINGS_DELETE: 'bookings.delete' as PermissionString,
  BOOKINGS_ALL: 'bookings.*' as PermissionString,
  
  AVAILABILITY_VIEW: 'availability.view' as PermissionString,
  AVAILABILITY_UPDATE: 'availability.update' as PermissionString,
  AVAILABILITY_ALL: 'availability.*' as PermissionString,

  REPORTS_VIEW: 'reports.view' as PermissionString,

  SETTINGS_VIEW: 'settings.view' as PermissionString,
  SETTINGS_UPDATE: 'settings.update' as PermissionString,
  SETTINGS_ALL: 'settings.*' as PermissionString,

  REVIEWS_VIEW: 'reviews.view' as PermissionString,
  REVIEWS_CREATE: 'reviews.create' as PermissionString,
  REVIEWS_ALL: 'reviews.*' as PermissionString,

  CUSTOMERS_VIEW: 'customers.view' as PermissionString,

  PROFILE_VIEW: 'profile.view' as PermissionString,
  PROFILE_UPDATE: 'profile.update' as PermissionString,

  ADMIN_ACCESS: 'admin.access' as PermissionString,
  STAFF_ACCESS: 'staff.access' as PermissionString,
  CASHIER_ACCESS: 'cashier.access' as PermissionString,
  CUSTOMER_ACCESS: 'customers.access' as PermissionString,

  RBAC_VIEW: 'rbac.view' as PermissionString,
  RBAC_CREATE: 'rbac.create' as PermissionString,
  RBAC_UPDATE: 'rbac.update' as PermissionString,
  RBAC_DELETE: 'rbac.delete' as PermissionString,
  RBAC_ALL: 'rbac.*' as PermissionString,

  PAGES_COURTS: 'pages.courts' as PermissionString,
  PAGES_BOOKINGS: 'pages.bookings' as PermissionString,
  PAGES_AVAILABILITY: 'pages.availability' as PermissionString,
  PAGES_RBAC: 'pages.rbac' as PermissionString,
  PAGES_VENUES: 'pages.venues' as PermissionString,
  PAGES_SPORT_TYPES: 'pages.sport-types' as PermissionString,
  PAGES_ALL: 'pages.*' as PermissionString,
  PAGES_HOME: 'pages.home' as PermissionString,
  PAGES_ADMIN: 'pages.admin' as PermissionString,
  PAGES_ADMIN_AVAILABILITY: 'pages.admin.availability' as PermissionString,
  PAGES_ADMIN_BOOKINGS: 'pages.admin.bookings' as PermissionString,
  PAGES_ADMIN_COURTS: 'pages.admin.courts' as PermissionString,
  PAGES_ADMIN_PAGES: 'pages.admin.pages' as PermissionString,
  PAGES_ADMIN_RBAC: 'pages.admin.rbac' as PermissionString,
  PAGES_CUSTOMER: 'pages.customer' as PermissionString,
  PAGES_CUSTOMER_BOOKINGS: 'pages.customer.bookings' as PermissionString,
  PAGES_CUSTOMER_CHECKOUT: 'pages.customer.checkout' as PermissionString,
  PAGES_STAFF: 'pages.staff' as PermissionString,
} as const;

export type PermissionConstant = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

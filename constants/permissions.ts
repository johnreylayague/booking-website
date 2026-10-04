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
  BOOKINGS_VIEW: 'bookings.view',
  BOOKINGS_CREATE: 'bookings.create',
  BOOKINGS_UPDATE: 'bookings.update',

  AVAILABILITY_VIEW: 'availability.view',
  AVAILABILITY_UPDATE: 'availability.update',

  REPORTS_VIEW: 'reports.view',

  REVIEWS_CREATE: 'reviews.create',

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

  PAGES_ADMIN_PAGES: 'pages.admin.pages',
} as const;

export type PermissionConstant = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

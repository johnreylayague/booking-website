/**
 * Permission constants, types, and seed data — single home for everything
 * permission-related in this app.
 *
 * Runtime constants (consumed by services, server actions, and the layout):
 * - `PERMISSIONS` — typed constant object covering all known permission keys.
 * - `PermissionString` — the string type for permission keys, e.g. "users.delete".
 * - `permission()` — helper for constructing one-off permission strings at runtime.
 * - `PermissionConstant` — union of every value in `PERMISSIONS`.
 *
 * Seed data (consumed by `prisma/seed.ts`):
 * - `PERMISSION_DEFINITIONS` — raw `{ resource, action, key }` triples; the source
 *   of truth that `PERMISSIONS` is typed against. Adding a new permission = add
 *   an entry here AND a matching constant in `PERMISSIONS`.
 * - `PermissionDefinition` — type derived from `PERMISSION_DEFINITIONS[number]`.
 * - `ROLE_PERMISSION_KEYS` — role slug → permission keys map. Seed creates the
 *   `auth_role_permission` rows from this.
 */

/**
 * Typed permission string, e.g. "users.delete"
 * Use permission() helper for one-off construction, or use PERMISSIONS constants.
 */
export type PermissionString = PermissionDefinition['key'];

/**
 * Helper to create a type-safe permission string.
 * Use for one-off permissions not covered by constants.
 *
 * @example
 * permission('users', 'delete')  // → "users.delete"
 */
export function permission(
  resource: PermissionDefinition['resource'],
  action: PermissionDefinition['action']
): PermissionString {
  return `${resource}.${action}` as PermissionString;
}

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

/**
 * Raw permission definitions — used by seed.ts to populate the Permission table.
 * Adding a new permission = add an entry here.
 */
export const PERMISSION_DEFINITIONS = [
  // users
  { resource: 'users', action: 'view', key: 'users.view' },
  { resource: 'users', action: 'create', key: 'users.create' },
  { resource: 'users', action: 'update', key: 'users.update' },
  { resource: 'users', action: 'delete', key: 'users.delete' },
  { resource: 'users', action: '*', key: 'users.*' },
  // bookings
  { resource: 'bookings', action: 'view', key: 'bookings.view' },
  { resource: 'bookings', action: 'create', key: 'bookings.create' },
  { resource: 'bookings', action: 'update', key: 'bookings.update' },
  { resource: 'bookings', action: 'delete', key: 'bookings.delete' },
  { resource: 'bookings', action: '*', key: 'bookings.*' },
  // availability (court availability, blocked slots, operating hours)
  { resource: 'availability', action: 'view', key: 'availability.view' },
  { resource: 'availability', action: 'update', key: 'availability.update' },
  { resource: 'availability', action: '*', key: 'availability.*' },
  // reports
  { resource: 'reports', action: 'view', key: 'reports.view' },
  // settings
  { resource: 'settings', action: 'view', key: 'settings.view' },
  { resource: 'settings', action: 'update', key: 'settings.update' },
  { resource: 'settings', action: '*', key: 'settings.*' },
  // reviews
  { resource: 'reviews', action: 'view', key: 'reviews.view' },
  { resource: 'reviews', action: 'create', key: 'reviews.create' },
  { resource: 'reviews', action: '*', key: 'reviews.*' },
  // customers
  { resource: 'customers', action: 'view', key: 'customers.view' },
  // profile
  { resource: 'profile', action: 'view', key: 'profile.view' },
  { resource: 'profile', action: 'update', key: 'profile.update' },
  // access (route guards — explicit)
  { resource: 'admin', action: 'access', key: 'admin.access' },
  { resource: 'staff', action: 'access', key: 'staff.access' },
  { resource: 'customers', action: 'access', key: 'customers.access' },
  { resource: 'cashier', action: 'access', key: 'cashier.access' },
  // rbac (managing roles/permissions/groups/users)
  { resource: 'rbac', action: 'view', key: 'rbac.view' },
  { resource: 'rbac', action: 'create', key: 'rbac.create' },
  { resource: 'rbac', action: 'update', key: 'rbac.update' },
  { resource: 'rbac', action: 'delete', key: 'rbac.delete' },
  { resource: 'rbac', action: '*', key: 'rbac.*' },
  // pages (per-page admin access — controls which admin pages a user can see)
  { resource: 'pages', action: 'courts', key: 'pages.courts' },
  { resource: 'pages', action: 'bookings', key: 'pages.bookings' },
  { resource: 'pages', action: 'availability', key: 'pages.availability' },
  { resource: 'pages', action: 'rbac', key: 'pages.rbac' },
  { resource: 'pages', action: 'venues', key: 'pages.venues' },
  { resource: 'pages', action: 'sport-types', key: 'pages.sport-types' },
  { resource: 'pages', action: '*', key: 'pages.*' },
  // pages — dedicated per-route permissions (one per page row).
  // Wildcard `pages.*` covers all of these, so existing role grants
  // for admin / super-admin continue to satisfy every page row.
  { resource: 'pages', action: 'home', key: 'pages.home' },
  { resource: 'pages', action: 'admin', key: 'pages.admin' },
  { resource: 'pages', action: 'admin.*', key: 'pages.admin.*' },
  { resource: 'pages', action: 'admin.availability', key: 'pages.admin.availability' },
  { resource: 'pages', action: 'admin.bookings', key: 'pages.admin.bookings' },
  { resource: 'pages', action: 'admin.courts', key: 'pages.admin.courts' },
  { resource: 'pages', action: 'admin.pages', key: 'pages.admin.pages' },
  { resource: 'pages', action: 'admin.rbac', key: 'pages.admin.rbac' },
  { resource: 'pages', action: 'customer', key: 'pages.customer' },
  { resource: 'pages', action: 'customer.*', key: 'pages.customer.*' },
  { resource: 'pages', action: 'customer.bookings', key: 'pages.customer.bookings' },
  { resource: 'pages', action: 'customer.checkout', key: 'pages.customer.checkout' },
  { resource: 'pages', action: 'staff', key: 'pages.staff' },
] as const;

export type PermissionDefinition = (typeof PERMISSION_DEFINITIONS)[number];

/**
 * Role → permission keys mapping for seed.
 * admin.access and staff.access are explicitly listed (not derived from role name).
 */
export const ROLE_PERMISSION_KEYS = {
  admin: [
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'rbac.*', 'pages.*', 'pages.admin.*', 'pages.rbac', 'pages.venues', 'pages.sport-types',
    'availability.*',
  ],
  'super-admin': [
    // super-admin has all admin permissions PLUS future system permissions
    'users.*', 'bookings.*', 'settings.*',
    'reports.view', 'customers.view',
    'profile.view', 'profile.update',
    'admin.access', 'staff.access', 'rbac.*',
    'pages.admin.*', 'pages.staff', 'pages.venues', 'pages.sport-types',
    'availability.*',
  ],
  staff: [
    'customers.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
    'staff.access',
    'pages.staff',
  ],
  cashier: [
    'cashier.access',
    'reports.view',
    'bookings.view', 'bookings.update',
    'profile.view', 'profile.update',
  ],
  customer: [
    'profile.view', 'profile.update',
    'bookings.create', 'bookings.view',
    'reviews.create', 'reviews.view',
    'customers.access',
    'pages.customer.*',
  ],
} as const;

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

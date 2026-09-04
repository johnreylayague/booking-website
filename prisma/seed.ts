import 'dotenv/config';
import {
  PrismaClient,
  type PageRouteType,
} from '../prisma/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { ensureOperatingHoursInvariant } from '../data/operating-hours-invariant';

/**
 * Raw permission definitions — used to populate the `auth_permission` table.
 * Adding a new permission = add an entry here and add a matching typed entry to
 * `PERMISSIONS` in `constants/permissions.ts`.
 */
const PERMISSION_DEFINITIONS = [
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
  {
    resource: 'pages',
    action: 'admin.availability',
    key: 'pages.admin.availability',
  },
  { resource: 'pages', action: 'admin.bookings', key: 'pages.admin.bookings' },
  { resource: 'pages', action: 'admin.courts', key: 'pages.admin.courts' },
  {
    resource: 'pages',
    action: 'admin.operating-hours',
    key: 'pages.admin.operating-hours',
  },
  { resource: 'pages', action: 'admin.pages', key: 'pages.admin.pages' },
  { resource: 'pages', action: 'admin.rbac', key: 'pages.admin.rbac' },
  {
    resource: 'pages',
    action: 'admin.sport-types',
    key: 'pages.admin.sport-types',
  },
  { resource: 'pages', action: 'admin.venues', key: 'pages.admin.venues' },
  { resource: 'pages', action: 'customer', key: 'pages.customer' },
  { resource: 'pages', action: 'customer.*', key: 'pages.customer.*' },
  {
    resource: 'pages',
    action: 'customer.bookings',
    key: 'pages.customer.bookings',
  },
  {
    resource: 'pages',
    action: 'customer.checkout',
    key: 'pages.customer.checkout',
  },
  {
    resource: 'pages',
    action: 'customer.dashboard',
    key: 'pages.customer.dashboard',
  },
  {
    resource: 'pages',
    action: 'customer.profile',
    key: 'pages.customer.profile',
  },
  { resource: 'pages', action: 'staff', key: 'pages.staff' },
  {
    resource: 'pages',
    action: 'staff.dashboard',
    key: 'pages.staff.dashboard',
  },
  // pages — cashier section (per-page access for cashier role)
  {
    resource: 'pages',
    action: 'cashier.dashboard',
    key: 'pages.cashier.dashboard',
  },
  { resource: 'pages', action: 'cashier.pos', key: 'pages.cashier.pos' },
  {
    resource: 'pages',
    action: 'cashier.bookings',
    key: 'pages.cashier.bookings',
  },
  {
    resource: 'pages',
    action: 'cashier.revenue',
    key: 'pages.cashier.revenue',
  },
] as const;

/**
 * Role → permission keys mapping for seed.
 * admin.access and staff.access are explicitly listed (not derived from role name).
 */
const ROLE_PERMISSION_KEYS = {
  admin: [
    'users.*',
    'bookings.*',
    'settings.*',
    'reports.view',
    'customers.view',
    'profile.view',
    'profile.update',
    'admin.access',
    'rbac.*',
    'pages.*',
    'pages.admin.*',
    'pages.rbac',
    'pages.venues',
    'pages.sport-types',
    'availability.*',
  ],
  'super-admin': [
    // super-admin has all admin permissions PLUS future system permissions
    'users.*',
    'bookings.*',
    'settings.*',
    'reports.view',
    'customers.view',
    'profile.view',
    'profile.update',
    'admin.access',
    'staff.access',
    'rbac.*',
    'pages.admin.*',
    'pages.staff',
    'pages.staff.dashboard',
    'pages.customer.dashboard',
    'pages.customer.profile',
    'availability.*',
  ],
  staff: [
    'customers.view',
    'bookings.view',
    'bookings.update',
    'profile.view',
    'profile.update',
    'staff.access',
    'pages.staff',
    'pages.staff.dashboard',
  ],
  cashier: [
    'cashier.access',
    'reports.view',
    'bookings.view',
    'bookings.update',
    'profile.view',
    'profile.update',
    'pages.cashier.dashboard',
    'pages.cashier.pos',
    'pages.cashier.bookings',
    'pages.cashier.revenue',
  ],
  customer: [
    'profile.view',
    'profile.update',
    'bookings.create',
    'bookings.view',
    'bookings.update',
    'reviews.create',
    'reviews.view',
    'customers.access',
    'pages.customer.*',
  ],
} as const;

const host = process.env.DB_HOST;
const port = process.env.DB_PORT
  ? parseInt(process.env.DB_PORT, 10)
  : undefined;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

const missing = [];
if (!host) missing.push('DB_HOST');
if (!process.env.DB_PORT) missing.push('DB_PORT');
if (!user) missing.push('DB_USER');
if (!password) missing.push('DB_PASSWORD');
if (!database) missing.push('DB_NAME');

if (missing.length > 0)
  throw new Error(`Missing required env vars: ${missing.join(', ')}`);

const adapter = new PrismaMariaDb({
  host,
  port,
  user,
  password,
  database,
  connectionLimit: 10,
});
const prisma = new PrismaClient({ adapter });

const DEFAULT_SLOT_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6..22

async function seedOperatingHourSlots(db: typeof prisma) {
  const rows = await db.operatingHours.findMany({ select: { id: true } });
  for (const row of rows) {
    const existing = await db.operatingHourSlot.findMany({
      where: { operatingHoursId: row.id },
      select: { hour: true },
    });
    const existingHours = new Set(
      existing.map((s: { hour: number }) => s.hour)
    );
    const missingHours = DEFAULT_SLOT_HOURS.filter(
      (h) => !existingHours.has(h)
    );
    if (missingHours.length > 0) {
      await db.operatingHourSlot.createMany({
        data: missingHours.map((hour) => ({ operatingHoursId: row.id, hour })),
      });
    }
  }
}

async function main() {
  await prisma.$transaction(
    async (tx) => {
      // 0. Seed RBAC — Permissions (using key field)
      const permissionRecords: { key: string; id: number }[] = [];
      for (const perm of PERMISSION_DEFINITIONS) {
        const record = await tx.permission.upsert({
          where: { key: perm.key },
          update: {},
          create: {
            resource: perm.resource,
            action: perm.action,
            key: perm.key,
          },
        });
        permissionRecords.push({ key: record.key, id: record.id });
      }

      const permByKey = (key: string) => {
        const found = permissionRecords.find((p) => p.key === key);
        if (!found) throw new Error(`Permission not found: ${key}`);
        return found.id;
      };

      // 0b. Seed RBAC — Roles (using slugs)
      const adminRole = await tx.role.upsert({
        where: { slug: 'admin' },
        update: {},
        create: { slug: 'admin', name: 'Administrator' },
      });

      const superAdminRole = await tx.role.upsert({
        where: { slug: 'super-admin' },
        update: {},
        create: { slug: 'super-admin', name: 'Super Admin' },
      });

      const staffRole = await tx.role.upsert({
        where: { slug: 'staff' },
        update: {},
        create: { slug: 'staff', name: 'Staff' },
      });

      const customerRole = await tx.role.upsert({
        where: { slug: 'customer' },
        update: {},
        create: { slug: 'customer', name: 'Customer' },
      });

      const cashierRole = await tx.role.upsert({
        where: { slug: 'cashier' },
        update: {},
        create: { slug: 'cashier', name: 'Cashier' },
      });

      // 0c. Seed RBAC — Groups (using slugs)
      const adminGroup = await tx.group.upsert({
        where: { slug: 'administrators' },
        update: {},
        create: {
          slug: 'administrators',
          name: 'Administrators',
          description: 'Admin users',
        },
      });

      const staffGroup = await tx.group.upsert({
        where: { slug: 'staff-team' },
        update: {},
        create: {
          slug: 'staff-team',
          name: 'Staff Team',
          description: 'Staff users',
        },
      });

      const cashierTeamGroup = await tx.group.upsert({
        where: { slug: 'cashier-team' },
        update: {},
        create: {
          slug: 'cashier-team',
          name: 'Cashier Team',
          description: 'Cashier users',
        },
      });

      const customerGroup = await tx.group.upsert({
        where: { slug: 'customers' },
        update: {},
        create: {
          slug: 'customers',
          name: 'Customers',
          description: 'Customer users',
        },
      });

      await tx.group.upsert({
        where: { slug: 'walkins' },
        update: {},
        create: {
          slug: 'walkins',
          name: 'Walk-ins',
          description: 'Walk-in customers',
        },
      });

      // 0d. Seed RBAC — GroupRoles
      for (const [group, role] of [
        [adminGroup, adminRole],
        [staffGroup, staffRole],
        [cashierTeamGroup, cashierRole],
        [customerGroup, customerRole],
      ]) {
        await tx.groupRole.upsert({
          where: { groupId_roleId: { groupId: group.id, roleId: role.id } },
          update: {},
          create: { groupId: group.id, roleId: role.id },
        });
      }

      // 0e. Seed RBAC — RolePermissions
      const rolePermissionSeeds: Array<
        [keyof typeof ROLE_PERMISSION_KEYS, number]
      > = [
        ['admin', adminRole.id],
        ['super-admin', superAdminRole.id],
        ['staff', staffRole.id],
        ['cashier', cashierRole.id],
        ['customer', customerRole.id],
      ];

      const rolePermissions = rolePermissionSeeds.flatMap(([roleKey, roleId]) =>
        ROLE_PERMISSION_KEYS[roleKey].map((key) => ({
          roleId,
          permissionId: permByKey(key),
        }))
      );

      await tx.rolePermission.createMany({
        data: rolePermissions,
        skipDuplicates: true,
      });

      // 0e.5 Seed RBAC — Pages (the universal page-access table).
      // Keys are explicit so an admin can feel the obligation to think
      // about who can access each URL.
      //
      // Access control is permission-only. Pages in a section (admin/staff/customer)
      // that have no specific permission gate get the section's access permission
      // (admin.access / staff.access / customers.access). Pages with a specific
      // permission (e.g. pages.courts) keep it — that permission is sufficient.
      const allPerms = await tx.permission.findMany({
        select: { id: true, key: true },
      });
      const permissionIdByKey = new Map<string, number>(
        allPerms.map((p) => [p.key, p.id])
      );

      const pageSeeds: Array<{
        pathPattern: string;
        displayName: string;
        requiredPermissionId: number | null;
        routeType: PageRouteType;
        sortOrder: number;
        /**
         * Lucide-react icon key. Resolved client-side by
         * `lib/utils/page-icons.ts`. Null falls back to LayoutDashboard.
         * See README.md → "Page icons" for the available keys.
         */
        icon: string | null;
      }> = [
        // Public
        {
          pathPattern: '/',
          displayName: 'Home',
          requiredPermissionId: null,
          routeType: 'UI',
          sortOrder: 0,
          icon: 'home',
        },
        {
          pathPattern: '/auth/customer',
          displayName: 'Customer Login',
          requiredPermissionId: permissionIdByKey.get('pages.customer') ?? null,
          routeType: 'UI',
          sortOrder: 1,
          icon: 'log-in',
        },
        {
          pathPattern: '/auth/admin/login',
          displayName: 'Admin Login',
          requiredPermissionId: permissionIdByKey.get('pages.admin') ?? null,
          routeType: 'UI',
          sortOrder: 5,
          icon: 'log-in',
        },
        {
          pathPattern: '/auth/staff/login',
          displayName: 'Staff Login',
          requiredPermissionId: permissionIdByKey.get('pages.staff') ?? null,
          routeType: 'UI',
          sortOrder: 7,
          icon: 'log-in',
        },
        {
          pathPattern: '/auth/cashier/login',
          displayName: 'Cashier Login',
          requiredPermissionId: permissionIdByKey.get('pages.cashier') ?? null,
          routeType: 'UI',
          sortOrder: 8,
          icon: 'log-in',
        },
        // Admin
        {
          pathPattern: '/admin',
          displayName: 'Dashboard',
          requiredPermissionId: permissionIdByKey.get('pages.admin.*') ?? null,
          routeType: 'UI',
          sortOrder: 10,
          icon: 'dashboard',
        },
        {
          pathPattern: '/admin/venues',
          displayName: 'Manage Venues',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.venues') ?? null,
          routeType: 'UI',
          sortOrder: 22,
          icon: 'map-pin',
        },
        {
          pathPattern: '/admin/sport-types',
          displayName: 'Manage Sport Types',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.sport-types') ?? null,
          routeType: 'UI',
          sortOrder: 23,
          icon: 'tag',
        },
        {
          pathPattern: '/admin/availability',
          displayName: 'Availability',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.availability') ?? null,
          routeType: 'UI',
          sortOrder: 30,
          icon: 'calendar',
        },
        {
          pathPattern: '/admin/operating-hours',
          displayName: 'Operating Hours',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.operating-hours') ?? null,
          routeType: 'UI',
          sortOrder: 31,
          icon: 'clock',
        },
        {
          pathPattern: '/admin/bookings',
          displayName: 'Bookings',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.bookings') ?? null,
          routeType: 'UI',
          sortOrder: 40,
          icon: 'list-ordered',
        },
        {
          pathPattern: '/admin/rbac',
          displayName: 'Roles & Permissions',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.rbac') ?? null,
          routeType: 'UI',
          sortOrder: 50,
          icon: 'shield',
        },
        {
          pathPattern: '/admin/pages',
          displayName: 'Pages',
          requiredPermissionId:
            permissionIdByKey.get('pages.admin.pages') ?? null,
          routeType: 'UI',
          sortOrder: 60,
          icon: 'file-text',
        },
        // Staff
        {
          pathPattern: '/staff',
          displayName: 'Staff Home',
          requiredPermissionId:
            permissionIdByKey.get('pages.staff.dashboard') ?? null,
          routeType: 'UI',
          sortOrder: 70,
          icon: 'briefcase',
        },
        // Cashier
        {
          pathPattern: '/cashier/dashboard',
          displayName: 'Dashboard',
          requiredPermissionId:
            permissionIdByKey.get('pages.cashier.dashboard') ?? null,
          routeType: 'UI',
          sortOrder: 71,
          icon: 'bar-chart',
        },
        {
          pathPattern: '/cashier/pos',
          displayName: 'POS',
          requiredPermissionId:
            permissionIdByKey.get('pages.cashier.pos') ?? null,
          routeType: 'UI',
          sortOrder: 72,
          icon: 'plus-circle',
        },
        {
          pathPattern: '/cashier/bookings',
          displayName: 'Bookings',
          requiredPermissionId:
            permissionIdByKey.get('pages.cashier.bookings') ?? null,
          routeType: 'UI',
          sortOrder: 73,
          icon: 'list-ordered',
        },
        {
          pathPattern: '/cashier/revenue',
          displayName: 'Revenue',
          requiredPermissionId:
            permissionIdByKey.get('pages.cashier.revenue') ?? null,
          routeType: 'UI',
          sortOrder: 74,
          icon: 'credit-card',
        },
        // Customer
        {
          pathPattern: '/customer',
          displayName: 'Account',
          requiredPermissionId:
            permissionIdByKey.get('pages.customer.dashboard') ?? null,
          routeType: 'UI',
          sortOrder: 80,
          icon: 'user',
        },
        {
          pathPattern: '/customer/bookings',
          displayName: 'My Bookings',
          requiredPermissionId:
            permissionIdByKey.get('pages.customer.bookings') ?? null,
          routeType: 'UI',
          sortOrder: 81,
          icon: 'calendar',
        },
        {
          pathPattern: '/customer/profile',
          displayName: 'Profile',
          requiredPermissionId:
            permissionIdByKey.get('pages.customer.profile') ?? null,
          routeType: 'UI',
          sortOrder: 82,
          icon: 'user',
        },
        // Public
        {
          pathPattern: '/courts/*',
          displayName: 'Court Detail',
          requiredPermissionId: permissionIdByKey.get('pages.courts') ?? null,
          routeType: 'UI',
          sortOrder: 90,
          icon: 'building',
        },
        {
          pathPattern: '/forbidden',
          displayName: 'Forbidden',
          requiredPermissionId: null,
          routeType: 'UI',
          sortOrder: 100,
          icon: 'ban',
        },
        // API (excluded from the gate; better-auth handles its own auth)
        {
          pathPattern: '/api/auth/**',
          displayName: 'Better Auth Routes',
          requiredPermissionId: null,
          routeType: 'API',
          sortOrder: 999,
          icon: 'key-round',
        },
      ];

      for (const page of pageSeeds) {
        await tx.page.upsert({
          where: { pathPattern: page.pathPattern },
          update: {
            displayName: page.displayName,
            requiredPermissionId: page.requiredPermissionId,
            routeType: page.routeType,
            sortOrder: page.sortOrder,
            icon: page.icon,
          },
          create: {
            pathPattern: page.pathPattern,
            displayName: page.displayName,
            requiredPermissionId: page.requiredPermissionId,
            routeType: page.routeType,
            sortOrder: page.sortOrder,
            icon: page.icon,
          },
        });
      }

      // Remove the old /cashier "Cashier Home" row — replaced by direct entry to POS.
      await tx.page.deleteMany({
        where: { pathPattern: '/cashier' },
      });

      // Deactivate the old /cashier/booking page row — it was renamed to /cashier/pos above.
      await tx.page.updateMany({
        where: { pathPattern: '/cashier/booking' },
        data: { isActive: false },
      });

      // Deactivate old booking sub-routes — replaced by /cashier/bookings tabbed page.
      await tx.page.updateMany({
        where: {
          pathPattern: {
            in: ['/cashier/booking-list', '/cashier/today', '/cashier/history'],
          },
        },
        data: { isActive: false },
      });

      // Deactivate the old /cashier/reports route — renamed to /cashier/dashboard
      // above. The upsert-by-pathPattern loop would CREATE a new dashboard row
      // on re-seed instead of updating the existing reports row, leaving two
      // stale rows. Deactivating the old path keeps it out of the sidebar and
      // out of `requirePageAccess` lookups while we wait for any bookmark to
      // resolve via the 308 redirect in `next.config.ts`.
      await tx.page.updateMany({
        where: { pathPattern: '/cashier/reports' },
        data: { isActive: false },
      });

      // 0f. Seed group-page assignments (auth_group_page)
      // Each group sees only the pages explicitly assigned to it.
      const allPages = await tx.page.findMany({ where: { isActive: true } });
      const pageByPath = new Map(allPages.map((p) => [p.pathPattern, p]));

      const groupPageSeeds: Array<[string, string[]]> = [
        // administrators — admin + all auth login pages + root
        [
          'administrators',
          [
            '/',
            '/auth/admin/login',
            '/auth/staff/login',
            '/auth/cashier/login',
            '/admin',
            '/admin/*',
          ],
        ],
        // staff-team — staff pages + root + auth login pages
        [
          'staff-team',
          ['/', '/auth/staff/login', '/auth/cashier/login', '/staff'],
        ],
        // cashier-team — cashier pages + root + cashier auth login
        ['cashier-team', ['/', '/auth/cashier/login']],
        // customers — customer portal + root + public pages
        [
          'customers',
          [
            '/',
            '/auth/customer',
            '/customer',
            '/customer/bookings',
            '/customer/profile',
            '/courts/*',
            '/forbidden',
            '/api/auth/**',
          ],
        ],
        // walkins — public-only pages
        [
          'walkins',
          ['/', '/auth/customer', '/courts/*', '/forbidden', '/api/auth/**'],
        ],
      ];

      for (const [groupSlug, pathPatterns] of groupPageSeeds) {
        const group = await tx.group.findUnique({ where: { slug: groupSlug } });
        if (!group) continue;

        for (const pattern of pathPatterns) {
          if (pattern.includes('*')) {
            // Wildcard: match all pages whose pathPattern starts with the prefix (strip trailing *)
            const prefix = pattern.replace(/\*/g, '');
            const matchedPages = allPages.filter((p) =>
              p.pathPattern.startsWith(prefix)
            );
            for (const page of matchedPages) {
              await tx.groupPage.upsert({
                where: {
                  groupId_pageId: { groupId: group.id, pageId: page.id },
                },
                update: {},
                create: { groupId: group.id, pageId: page.id },
              });
            }
          } else {
            const page = pageByPath.get(pattern);
            if (!page) continue;
            await tx.groupPage.upsert({
              where: { groupId_pageId: { groupId: group.id, pageId: page.id } },
              update: {},
              create: { groupId: group.id, pageId: page.id },
            });
          }
        }
      }

      // 0f-2. Seed admin user
      const adminEmail = process.env.ADMIN_EMAIL;
      const adminPassword = process.env.ADMIN_PASSWORD;

      if (
        adminEmail &&
        adminPassword &&
        !(await tx.user.findUnique({ where: { email: adminEmail } }))
      ) {
        const { hashPassword } = await import('better-auth/crypto');
        const { generateId } = await import('@better-auth/core/utils/id');

        const admin = await tx.user.create({
          data: {
            id: generateId(),
            email: adminEmail,
            name: 'Admin',
            userGroups: {
              create: {
                group: { connect: { slug: 'administrators' } },
              },
            },
          },
        });

        await tx.account.create({
          data: {
            id: generateId(),
            userId: admin.id,
            accountId: admin.email,
            providerId: 'credential',
            password: await hashPassword(adminPassword),
          },
        });
      }

      // 0g. Seed staff user
      const staffEmail = process.env.STAFF_EMAIL;
      const staffPassword = process.env.STAFF_PASSWORD;

      if (
        staffEmail &&
        staffPassword &&
        !(await tx.user.findUnique({ where: { email: staffEmail } }))
      ) {
        const { hashPassword } = await import('better-auth/crypto');
        const { generateId } = await import('@better-auth/core/utils/id');

        const staff = await tx.user.create({
          data: {
            id: generateId(),
            email: staffEmail,
            name: 'Staff',
            userGroups: {
              create: {
                group: { connect: { slug: 'staff-team' } },
              },
            },
          },
        });

        await tx.account.create({
          data: {
            id: generateId(),
            userId: staff.id,
            accountId: staff.email,
            providerId: 'credential',
            password: await hashPassword(staffPassword),
          },
        });
      }

      // 0g-bis. Seed cashier demo user (used by E2E tests + manual QA at /auth/cashier/login).
      // Mirrors ADMIN_EMAIL/ADMIN_PASSWORD — both env-driven with safe dev defaults.
      const cashierEmail = process.env.CASHIER_EMAIL ?? 'cashier@example.com';
      const cashierPassword = process.env.CASHIER_PASSWORD ?? 'Cashier123!';
      if (!(await tx.user.findUnique({ where: { email: cashierEmail } }))) {
        const { hashPassword } = await import('better-auth/crypto');
        const { generateId } = await import('@better-auth/core/utils/id');

        const cashier = await tx.user.create({
          data: {
            id: 'cashier-test-id-001',
            email: cashierEmail,
            name: 'Test Cashier',
            userGroups: {
              create: {
                group: { connect: { slug: 'cashier-team' } },
              },
            },
          },
        });

        await tx.account.create({
          data: {
            id: generateId(),
            userId: cashier.id,
            accountId: cashier.email,
            providerId: 'credential',
            password: await hashPassword(cashierPassword),
          },
        });

        console.log(
          `Seeded cashier user: ${cashierEmail} / ${cashierPassword}`
        );
      }

      // 0h. Seed test user in Customers group
      if (!(await tx.user.findUnique({ where: { id: 'user-1' } }))) {
        await tx.user.create({
          data: {
            id: 'user-1',
            email: 'test@example.com',
            name: 'Test User',
            userGroups: {
              create: {
                group: { connect: { slug: 'customers' } },
              },
            },
          },
        });
      }

      // 0i. Seed reviewer test user (for testing reviews feature)
      const reviewerEmail = 'reviewer@example.com';
      const reviewerPassword = 'Reviewer123!';
      if (!(await tx.user.findUnique({ where: { email: reviewerEmail } }))) {
        const { hashPassword } = await import('better-auth/crypto');
        const { generateId } = await import('@better-auth/core/utils/id');

        const reviewer = await tx.user.create({
          data: {
            id: generateId(),
            email: reviewerEmail,
            name: 'Review Tester',
            userGroups: {
              create: {
                group: { connect: { slug: 'customers' } },
              },
            },
          },
        });

        await tx.account.create({
          data: {
            id: generateId(),
            userId: reviewer.id,
            accountId: reviewer.email,
            providerId: 'credential',
            password: await hashPassword(reviewerPassword),
          },
        });

        console.log(
          `Seeded reviewer user: ${reviewerEmail} / ${reviewerPassword}`
        );
      }
    },
    { timeout: 120000 }
  );

  // 0i. Ensure operating hours rows exist for all courts × days
  await ensureOperatingHoursInvariant(prisma);
  console.log('Ensured operating hours invariant (court × day rows).');

  // 0j. Seed default operating hour slots (hours 6–22 per day)
  await seedOperatingHourSlots(prisma);
  console.log('Seeded default operating hour slots (hours 6–22).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

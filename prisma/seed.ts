import 'dotenv/config';
import { PrismaClient, type PageRouteType } from '../prisma/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../lib/auth/permissions-seed';

const host = process.env.DB_HOST;
const port = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : undefined;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

const missing = [];
if (!host) missing.push('DB_HOST');
if (!process.env.DB_PORT) missing.push('DB_PORT');
if (!user) missing.push('DB_USER');
if (!password) missing.push('DB_PASSWORD');
if (!database) missing.push('DB_NAME');

if (missing.length > 0) throw new Error(`Missing required env vars: ${missing.join(', ')}`);

const adapter = new PrismaMariaDb({ host, port, user, password, database, connectionLimit: 5 });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.$transaction(async (tx) => {
    // 0. Seed RBAC — Permissions (using key field)
    const permissionRecords: { key: string; id: string }[] = [];
    for (const perm of PERMISSION_DEFINITIONS) {
      const record = await tx.permission.upsert({
        where: { key: perm.key },
        update: {},
        create: { resource: perm.resource, action: perm.action, key: perm.key },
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

    // 0c. Seed RBAC — Groups (using slugs)
    const adminGroup = await tx.group.upsert({
      where: { slug: 'administrators' },
      update: {},
      create: { slug: 'administrators', name: 'Administrators', description: 'Admin users' },
    });

    const superAdminGroup = await tx.group.upsert({
      where: { slug: 'super-admins' },
      update: {},
      create: { slug: 'super-admins', name: 'Super Admins', description: 'Super admin users' },
    });

    const staffGroup = await tx.group.upsert({
      where: { slug: 'staff-team' },
      update: {},
      create: { slug: 'staff-team', name: 'Staff Team', description: 'Staff users' },
    });

    const customerGroup = await tx.group.upsert({
      where: { slug: 'customers' },
      update: {},
      create: { slug: 'customers', name: 'Customers', description: 'Customer users' },
    });

    // 0d. Seed RBAC — GroupRoles
    for (const [group, role] of [
      [adminGroup, adminRole],
      [superAdminGroup, superAdminRole],
      [staffGroup, staffRole],
      [customerGroup, customerRole],
    ]) {
      await tx.groupRole.upsert({
        where: { groupId_roleId: { groupId: group.id, roleId: role.id } },
        update: {},
        create: { groupId: group.id, roleId: role.id },
      });
    }

    // 0e. Seed RBAC — RolePermissions
    const rolePermissionSeeds: Array<[keyof typeof ROLE_PERMISSION_KEYS, string]> = [
      ['admin', adminRole.id],
      ['super-admin', superAdminRole.id],
      ['staff', staffRole.id],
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
    const pageSeeds: Array<{
      pathPattern: string;
      displayName: string;
      requiredPermission: string | null;
      requiredUserKind: string | null;
      routeType: PageRouteType;
      sortOrder: number;
    }> = [
      // Public
      { pathPattern: '/',                   displayName: 'Home',              requiredPermission: null,                 requiredUserKind: null,       routeType: 'UI', sortOrder: 0  },
      { pathPattern: '/auth',               displayName: 'Sign In',           requiredPermission: null,                 requiredUserKind: 'guest',   routeType: 'UI', sortOrder: 1  },
      // Admin
      { pathPattern: '/admin',              displayName: 'Dashboard',         requiredPermission: null,                 requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 10 },
      { pathPattern: '/admin/courts',       displayName: 'Manage Courts',     requiredPermission: 'pages.courts',       requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 20 },
      { pathPattern: '/admin/courts/*',     displayName: 'Court Detail',      requiredPermission: 'pages.courts',       requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 21 },
      { pathPattern: '/admin/availability', displayName: 'Availability',      requiredPermission: 'pages.availability', requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 30 },
      { pathPattern: '/admin/bookings',     displayName: 'Bookings',          requiredPermission: 'pages.bookings',     requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 40 },
      { pathPattern: '/admin/rbac',         displayName: 'Roles & Permissions', requiredPermission: 'pages.rbac',       requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 50 },
      { pathPattern: '/admin/pages',        displayName: 'Pages',             requiredPermission: 'pages.rbac',         requiredUserKind: 'admin',   routeType: 'UI', sortOrder: 60 },
      // Staff
      { pathPattern: '/staff',              displayName: 'Staff Home',        requiredPermission: null,                 requiredUserKind: 'staff',   routeType: 'UI', sortOrder: 70 },
      // Customer
      { pathPattern: '/customer',           displayName: 'Account',           requiredPermission: null,                 requiredUserKind: 'customer', routeType: 'UI', sortOrder: 80 },
      { pathPattern: '/customer/bookings',  displayName: 'My Bookings',       requiredPermission: null,                 requiredUserKind: 'customer', routeType: 'UI', sortOrder: 81 },
      { pathPattern: '/customer/checkout',  displayName: 'Checkout',          requiredPermission: 'bookings.create',    requiredUserKind: 'customer', routeType: 'UI', sortOrder: 82 },
      { pathPattern: '/customer/profile',   displayName: 'Profile',           requiredPermission: 'profile.update',     requiredUserKind: 'customer', routeType: 'UI', sortOrder: 83 },
      // API (excluded from the gate; better-auth handles its own auth)
      { pathPattern: '/api/auth/**',        displayName: 'Better Auth Routes', requiredPermission: null,                requiredUserKind: null,       routeType: 'API', sortOrder: 999 },
    ];

    for (const page of pageSeeds) {
      await tx.page.upsert({
        where: { pathPattern: page.pathPattern },
        update: {
          displayName: page.displayName,
          requiredPermission: page.requiredPermission,
          requiredUserKind: page.requiredUserKind,
          routeType: page.routeType,
          sortOrder: page.sortOrder,
        },
        create: page,
      });
    }

    // 0f. Seed admin user
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (adminEmail && adminPassword && !(await tx.user.findUnique({ where: { email: adminEmail } }))) {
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

    if (staffEmail && staffPassword && !(await tx.user.findUnique({ where: { email: staffEmail } }))) {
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
  }, { timeout: 30000 });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

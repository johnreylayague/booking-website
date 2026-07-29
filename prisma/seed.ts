import 'server-only';
import { PrismaClient } from './generated/prisma';
import { PERMISSION_DEFINITIONS, ROLE_PERMISSION_KEYS } from '../lib/auth/permissions-seed';

const prisma = new PrismaClient();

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
    async function seedRolePermissions(roleKey: keyof typeof ROLE_PERMISSION_KEYS, roleId: string) {
      const keys = ROLE_PERMISSION_KEYS[roleKey];
      for (const key of keys) {
        await tx.rolePermission.upsert({
          where: {
            roleId_permissionId: { roleId, permissionId: permByKey(key) },
          },
          update: {},
          create: { roleId, permissionId: permByKey(key) },
        });
      }
    }

    await seedRolePermissions('admin', adminRole.id);
    await seedRolePermissions('super-admin', superAdminRole.id);
    await seedRolePermissions('staff', staffRole.id);
    await seedRolePermissions('customer', customerRole.id);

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
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

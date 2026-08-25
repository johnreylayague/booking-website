import 'server-only';

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/prisma/generated/prisma/client';

export type RoleRecord = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
};

export async function createRoleRecord(data: {
  slug: string;
  name: string;
  description: string | null;
}): Promise<RoleRecord> {
  return prisma.role.create({ data });
}

export async function findRoleById(
  roleId: number
): Promise<{ id: number; slug: string } | null> {
  return prisma.role.findUnique({
    where: { id: roleId },
    select: { id: true, slug: true },
  });
}

export async function updateRoleRecord(
  roleId: number,
  data: { name: string; description: string | null }
): Promise<void> {
  await prisma.role.update({
    where: { id: roleId },
    data,
  });
}

export async function countUsersWithRole(roleId: number): Promise<number> {
  return prisma.userRole.count({ where: { roleId } });
}

export async function countGroupsWithRole(roleId: number): Promise<number> {
  return prisma.groupRole.count({ where: { roleId } });
}

export async function deleteRoleRecord(roleId: number): Promise<void> {
  await prisma.role.delete({ where: { id: roleId } });
}

export async function setRolePermissionsRecord(
  roleId: number,
  permissionIds: number[]
): Promise<void> {
  await prisma.rolePermission.deleteMany({ where: { roleId } });
  if (permissionIds.length) {
    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
      skipDuplicates: true,
    });
  }
}

export async function findPermissionsByIds(
  ids: number[]
): Promise<{ id: number }[]> {
  if (!ids.length) return [];
  return prisma.permission.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
}

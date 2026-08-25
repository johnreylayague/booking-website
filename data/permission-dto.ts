import 'server-only';

import { prisma } from '@/lib/prisma';

export type PermissionRecord = {
  id: number;
  resource: string;
  action: string;
  key: string;
};

export async function createPermissionRecord(data: {
  resource: string;
  action: string;
  key: string;
}): Promise<PermissionRecord> {
  return prisma.permission.create({ data });
}

export async function findPermissionById(
  permissionId: number
): Promise<{ id: number; key: string } | null> {
  return prisma.permission.findUnique({
    where: { id: permissionId },
    select: { id: true, key: true },
  });
}

export async function updatePermissionRecord(
  permissionId: number,
  data: { resource: string; action: string; key: string }
): Promise<void> {
  await prisma.permission.update({
    where: { id: permissionId },
    data,
  });
}

export async function countRolesWithPermission(
  permissionId: number
): Promise<number> {
  return prisma.rolePermission.count({ where: { permissionId } });
}

export async function countPagesWithPermission(
  permissionId: number
): Promise<number> {
  return prisma.page.count({ where: { requiredPermissionId: permissionId } });
}

export async function deletePermissionRecord(
  permissionId: number
): Promise<void> {
  await prisma.permission.delete({ where: { id: permissionId } });
}

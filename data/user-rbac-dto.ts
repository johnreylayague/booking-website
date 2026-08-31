import 'server-only';

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/prisma/generated/prisma/client';

export async function findUserById(
  userId: string
): Promise<{ id: string } | null> {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
}

export async function verifyGroupIdsExist(ids: number[]): Promise<boolean> {
  if (!ids.length) return true;
  const found = await prisma.group.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  return found.length === ids.length;
}

export async function verifyRoleIdsExist(ids: number[]): Promise<boolean> {
  if (!ids.length) return true;
  const found = await prisma.role.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  return found.length === ids.length;
}

export async function setUserGroupsRecord(
  userId: string,
  groupIds: number[]
): Promise<void> {
  await prisma.userGroup.deleteMany({ where: { userId } });
  if (groupIds.length) {
    await prisma.userGroup.createMany({
      data: groupIds.map((groupId) => ({ userId, groupId })),
      skipDuplicates: true,
    });
  }
}

export async function setUserRolesRecord(
  userId: string,
  roleIds: number[]
): Promise<void> {
  await prisma.userRole.deleteMany({ where: { userId } });
  if (roleIds.length) {
    await prisma.userRole.createMany({
      data: roleIds.map((roleId) => ({ userId, roleId })),
      skipDuplicates: true,
    });
  }
}

export async function setUserMembershipsRecord(
  tx: Prisma.TransactionClient,
  userId: string,
  groupIds: number[],
  roleIds: number[]
): Promise<void> {
  if (groupIds.length) {
    await tx.userGroup.createMany({
      data: groupIds.map((groupId) => ({ userId, groupId })),
      skipDuplicates: true,
    });
  }
  if (roleIds.length) {
    await tx.userRole.createMany({
      data: roleIds.map((roleId) => ({ userId, roleId })),
      skipDuplicates: true,
    });
  }
}

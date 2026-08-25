import 'server-only';

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/prisma/generated/prisma/client';

export type GroupRecord = {
  id: number;
  slug: string;
  name: string;
  description: string | null;
};

export async function createGroupRecord(data: {
  slug: string;
  name: string;
  description: string | null;
}): Promise<GroupRecord> {
  return prisma.group.create({ data });
}

export async function findGroupById(
  groupId: number
): Promise<{ id: number; slug: string } | null> {
  return prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true, slug: true },
  });
}

export async function updateGroupRecord(
  groupId: number,
  data: { name: string; description: string | null }
): Promise<void> {
  await prisma.group.update({
    where: { id: groupId },
    data,
  });
}

export async function countUsersInGroup(groupId: number): Promise<number> {
  return prisma.userGroup.count({ where: { groupId } });
}

export async function deleteGroupRecord(groupId: number): Promise<void> {
  await prisma.group.delete({ where: { id: groupId } });
}

export async function findRolesByIds(ids: number[]): Promise<{ id: number }[]> {
  if (!ids.length) return [];
  return prisma.role.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
}

export async function setGroupRolesRecord(
  groupId: number,
  roleIds: number[]
): Promise<void> {
  await prisma.groupRole.deleteMany({ where: { groupId } });
  if (roleIds.length) {
    await prisma.groupRole.createMany({
      data: roleIds.map((roleId) => ({ groupId, roleId })),
      skipDuplicates: true,
    });
  }
}

export async function findUsersByIds(ids: string[]): Promise<{ id: string }[]> {
  if (!ids.length) return [];
  return prisma.user.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
}

export async function findCurrentGroupMemberIds(
  groupId: number
): Promise<string[]> {
  const members = await prisma.userGroup.findMany({
    where: { groupId },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}

export async function addGroupMembers(
  groupId: number,
  userIds: string[]
): Promise<void> {
  if (!userIds.length) return;
  await prisma.userGroup.createMany({
    data: userIds.map((userId) => ({ groupId, userId })),
    skipDuplicates: true,
  });
}

export async function removeGroupMembers(
  groupId: number,
  userIds: string[]
): Promise<void> {
  if (!userIds.length) return;
  await prisma.userGroup.deleteMany({
    where: { groupId, userId: { in: userIds } },
  });
}

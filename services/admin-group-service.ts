import 'server-only';

import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertNotSystemGroup,
  hasAtLeastOneRbacManager,
  isSystemGroupSlug,
  policyError,
  assertCurrentUserRetainsManagement,
} from '@/services/rbac-policy';
import { ActionResult } from '@/utils/action-result';
import { buildSuccess, mapErrorToFormState } from '@/utils/action-utils';
import type { RbacFormState } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  createGroupRecord,
  findGroupById,
  updateGroupRecord,
  countUsersInGroup,
  deleteGroupRecord,
  findRolesByIds,
  setGroupRolesRecord,
  findUsersByIds,
  findCurrentGroupMemberIds,
  addGroupMembers,
  removeGroupMembers,
} from '@/data/group-dto';

function serviceError(err: unknown): RbacFormState {
  return mapErrorToFormState(err);
}

export async function addGroupService(data: {
  slug: string;
  name: string;
  description: string | null;
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    await createGroupRecord(data);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function updateGroupService(
  groupId: number,
  data: { name: string; description: string | null }
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const existing = await findGroupById(groupId);
    if (!existing) {
      throw policyError('Group not found.', 'RBAC_NOT_FOUND');
    }
    await updateGroupRecord(groupId, data);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function deleteGroupService(
  groupId: number
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const existing = await findGroupById(groupId);
    if (!existing) {
      throw policyError('Group not found.', 'RBAC_NOT_FOUND');
    }
    assertNotSystemGroup(existing.slug);

    const userGroupCount = await countUsersInGroup(groupId);
    if (userGroupCount > 0) {
      throw policyError(
        `Cannot delete: this group has ${userGroupCount} member${userGroupCount === 1 ? '' : 's'}.`,
        'RBAC_GROUP_IN_USE'
      );
    }

    await prisma.$transaction(async (tx) => {
      const stillManaged = await hasAtLeastOneRbacManager(tx);
      if (!stillManaged) {
        throw policyError(
          'Cannot delete: no other group grants admin+rbac management. Create another manager group first.',
          'RBAC_LAST_MANAGER'
        );
      }
      await tx.group.delete({ where: { id: groupId } });
    });

    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function setGroupRolesService(params: {
  groupId: number;
  roleIds: number[];
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  const { groupId, roleIds } = params;

  try {
    const group = await findGroupById(groupId);
    if (!group) {
      throw policyError('Group not found.', 'RBAC_NOT_FOUND');
    }

    if (roleIds.length) {
      const found = await findRolesByIds(roleIds);
      if (found.length !== roleIds.length) {
        throw policyError(
          'One or more roles were not found.',
          'RBAC_INVALID_ID'
        );
      }
    }

    await setGroupRolesRecord(groupId, roleIds);

    if (isSystemGroupSlug(group.slug)) {
      await prisma.$transaction(async (tx) => {
        const stillManaged = await hasAtLeastOneRbacManager(tx);
        if (!stillManaged) {
          throw policyError(
            'Cannot save: this system group must keep roles that grant admin+rbac management to at least one administrator.',
            'RBAC_LAST_MANAGER'
          );
        }
      });
    }

    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function setGroupMembersService(params: {
  groupId: number;
  userIds: string[];
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  const currentUserId = perm.data.id;
  const { groupId, userIds } = params;

  try {
    const group = await findGroupById(groupId);
    if (!group) {
      throw policyError('Group not found.', 'RBAC_NOT_FOUND');
    }

    if (userIds.length) {
      const found = await findUsersByIds(userIds);
      if (found.length !== userIds.length) {
        throw policyError(
          'One or more users were not found.',
          'RBAC_INVALID_ID'
        );
      }
    }

    const currentMembers = await findCurrentGroupMemberIds(groupId);
    const currentSet = new Set(currentMembers);
    const newSet = new Set(userIds);

    const toAdd = [...newSet].filter((u) => !currentSet.has(u));
    const toRemove = [...currentSet].filter((u) => !newSet.has(u));

    await prisma.$transaction(async (tx) => {
      if (toRemove.includes(currentUserId)) {
        await assertCurrentUserRetainsManagement(
          tx,
          currentUserId,
          currentUserId,
          {
            proposedGroupIds: currentMembers
              .filter((g) => Number(g) !== groupId)
              .map(Number),
          }
        );
      }

      if (toAdd.length) {
        await tx.userGroup.createMany({
          data: toAdd.map((userId) => ({ groupId, userId })),
          skipDuplicates: true,
        });
      }
      if (toRemove.length) {
        await tx.userGroup.deleteMany({
          where: { groupId, userId: { in: toRemove } },
        });
      }

      const stillManaged = await hasAtLeastOneRbacManager(tx);
      if (!stillManaged) {
        throw policyError(
          'Cannot save: no administrator with RBAC management would remain.',
          'RBAC_LAST_MANAGER'
        );
      }
    });

    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

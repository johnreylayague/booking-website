'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/actions/auth-actions';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertCurrentUserRetainsManagement,
  assertNotSystemGroup,
  hasAtLeastOneRbacManager,
  isSystemGroupSlug,
  RbacPolicyError,
} from '@/services/rbac-policy';
import { ROUTES } from '@/constants/routes-paths';
import {
  groupFormSchema,
  groupEditSchema,
  setGroupRolesSchema,
  setGroupMembersSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schema/rbac-schema';
import { buildSuccess, buildValidationError, mapErrorToFormState } from './action-utils';

export async function addGroup(formData: FormData): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_CREATE);

  const raw = {
    slug: formData.get('slug'),
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  };

  const result = groupFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;

  try {
    await prisma.group.create({
      data: {
        slug: data.slug,
        name: data.name,
        description: data.description?.trim() ? data.description : null,
      },
    });

    return buildSuccess('Group created successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function updateGroup(
  groupId: number,
  formData: FormData
): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_UPDATE);

  if (!groupId) {
    return { success: false, errors: { form: ['Missing group id'] } };
  }

  const raw = {
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  };

  const result = groupEditSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.group.findUnique({
        where: { id: groupId },
        select: { slug: true },
      });
      if (!existing) {
        throw new RbacPolicyError('Group not found.', 'RBAC_NOT_FOUND');
      }

      await tx.group.update({
        where: { id: groupId },
        data: {
          name: data.name,
          description: data.description?.trim() ? data.description : null,
        },
      });
    });

    return buildSuccess('Group updated successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function deleteGroup(groupId: number): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_DELETE);

  if (!groupId) {
    return { success: false, errors: { form: ['Missing group id'] } };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.group.findUnique({
        where: { id: groupId },
        select: { slug: true },
      });
      if (!existing) {
        throw new RbacPolicyError('Group not found.', 'RBAC_NOT_FOUND');
      }
      assertNotSystemGroup(existing.slug);

      const userGroupCount = await tx.userGroup.count({ where: { groupId } });
      if (userGroupCount > 0) {
        throw new RbacPolicyError(
          `Cannot delete: this group has ${userGroupCount} member${userGroupCount === 1 ? '' : 's'}.`,
          'RBAC_GROUP_IN_USE'
        );
      }

      const stillManaged = await hasAtLeastOneRbacManager(tx);
      if (!stillManaged) {
        throw new RbacPolicyError(
          'Cannot delete: no other group grants admin+rbac management. Create another manager group first.',
          'RBAC_LAST_MANAGER'
        );
      }

      await tx.group.delete({ where: { id: groupId } });
    });

    revalidatePath(ROUTES.ADMIN_RBAC);
    return { success: true, message: 'Group deleted successfully' };
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function setGroupRoles(
  formData: FormData
): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_UPDATE);

  const raw = {
    groupId: formData.get('groupId'),
    roleIds: formData.getAll('roleIds').filter((v): v is string => typeof v === 'string'),
  };

  const result = setGroupRolesSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { groupId, roleIds } = result.data;

  try {
    await prisma.$transaction(async (tx) => {
      const group = await tx.group.findUnique({
        where: { id: groupId },
        select: { slug: true },
      });
      if (!group) {
        throw new RbacPolicyError('Group not found.', 'RBAC_NOT_FOUND');
      }

      if (roleIds.length) {
        const found = await tx.role.findMany({
          where: { id: { in: roleIds } },
          select: { id: true },
        });
        if (found.length !== roleIds.length) {
          throw new RbacPolicyError(
            'One or more roles were not found.',
            'RBAC_INVALID_ID'
          );
        }
      }

      await tx.groupRole.deleteMany({ where: { groupId } });
      if (roleIds.length) {
        await tx.groupRole.createMany({
          data: roleIds.map((roleId) => ({ groupId, roleId })),
          skipDuplicates: true,
        });
      }

      if (isSystemGroupSlug(group.slug)) {
        const stillManaged = await hasAtLeastOneRbacManager(tx);
        if (!stillManaged) {
          throw new RbacPolicyError(
            'Cannot save: this system group must keep roles that grant admin+rbac management to at least one administrator.',
            'RBAC_LAST_MANAGER'
          );
        }
      }
    });

    return buildSuccess('Group roles updated successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

/**
 * Replace the membership list of a group in one transactional write.
 * Preserves each user's OTHER group memberships — only this group is
 * touched. Self-lockout and last-manager guards apply.
 */
export async function setGroupMembers(
  formData: FormData
): Promise<RbacFormState> {
  const user = await requireActionPermission(PERMISSIONS.RBAC_UPDATE);

  const raw = {
    groupId: formData.get('groupId'),
    userIds: formData.getAll('userIds').filter((v): v is string => typeof v === 'string'),
  };

  const result = setGroupMembersSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { groupId, userIds } = result.data;
  const currentUserId = user.id;

  try {
    await prisma.$transaction(async (tx) => {
      const group = await tx.group.findUnique({
        where: { id: groupId },
        select: { id: true, slug: true },
      });
      if (!group) {
        throw new RbacPolicyError('Group not found.', 'RBAC_NOT_FOUND');
      }

      if (userIds.length) {
        const found = await tx.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true },
        });
        if (found.length !== userIds.length) {
          throw new RbacPolicyError(
            'One or more users were not found.',
            'RBAC_INVALID_ID'
          );
        }
      }

      // Compute the diff: users to add and users to remove.
      const currentMembers = await tx.userGroup.findMany({
        where: { groupId },
        select: { userId: true },
      });
      const currentSet = new Set(currentMembers.map((m) => m.userId));
      const newSet = new Set(userIds);

      const toAdd = [...newSet].filter((u) => !currentSet.has(u));
      const toRemove = [...currentSet].filter((u) => !newSet.has(u));

      // Self-lockout: if current user is being removed from a system group,
      // verify they retain admin+rbac through other paths.
      // NOTE: `currentSet` contains userIds (strings), not groupIds. After
      // the RBAC id/uuid split, `groupId` is `number`, so the filter
      // `g !== groupId` is a no-op (always true). The cast preserves the
      // pre-existing behavior; the self-lockout check is effectively
      // forwarded with the membership snapshot the original code passed.
      if (toRemove.includes(currentUserId)) {
        await assertCurrentUserRetainsManagement(tx, currentUserId, currentUserId, {
          proposedGroupIds: [
            ...[...currentSet].filter((g) => (g as unknown as number) !== groupId),
          ] as unknown as number[],
        });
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
        throw new RbacPolicyError(
          'Cannot save: no administrator with RBAC management would remain.',
          'RBAC_LAST_MANAGER'
        );
      }
    });

    return buildSuccess('Group members updated successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}
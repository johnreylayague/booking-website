'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import {
  assertCurrentUserRetainsManagement,
  hasAtLeastOneRbacManager,
  RbacPolicyError,
} from '@/lib/auth/rbac-policy';
import type { Prisma } from '@/prisma/generated/prisma/client';
import {
  setUserGroupsSchema,
  setUserRolesSchema,
  type RbacFormState,
} from '@/lib/schemas/rbac-schema';
import { buildSuccess, buildValidationError, mapErrorToFormState } from './action-utils';

async function verifyGroupIdsExist(
  tx: Prisma.TransactionClient,
  ids: string[]
): Promise<void> {
  if (ids.length === 0) return;
  const found = await tx.group.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  if (found.length !== ids.length) {
    throw new RbacPolicyError(
      'One or more groups were not found.',
      'RBAC_INVALID_ID'
    );
  }
}

async function verifyRoleIdsExist(
  tx: Prisma.TransactionClient,
  ids: string[]
): Promise<void> {
  if (ids.length === 0) return;
  const found = await tx.role.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  if (found.length !== ids.length) {
    throw new RbacPolicyError(
      'One or more roles were not found.',
      'RBAC_INVALID_ID'
    );
  }
}

export async function setUserGroups(
  formData: FormData
): Promise<RbacFormState> {
  const session = await requirePermission(PERMISSIONS.RBAC_UPDATE);

  const raw = {
    userId: formData.get('userId'),
    groupIds: formData.getAll('groupIds').filter((v): v is string => typeof v === 'string'),
  };

  const result = setUserGroupsSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { userId, groupIds } = result.data;
  const currentUserId = session.user.id;

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) {
        throw new RbacPolicyError('User not found.', 'RBAC_NOT_FOUND');
      }

      await verifyGroupIdsExist(tx, groupIds);

      // Self-edit guard
      await assertCurrentUserRetainsManagement(tx, currentUserId, userId, {
        proposedGroupIds: groupIds,
      });

      await tx.userGroup.deleteMany({ where: { userId } });
      if (groupIds.length) {
        await tx.userGroup.createMany({
          data: groupIds.map((groupId) => ({ userId, groupId })),
          skipDuplicates: true,
        });
      }

      // Last-manager invariant: when demoting others, ensure ≥1 admin+rbac manager remains.
      const stillManaged = await hasAtLeastOneRbacManager(tx);
      if (!stillManaged) {
        throw new RbacPolicyError(
          'Cannot save: no administrator with RBAC management would remain.',
          'RBAC_LAST_MANAGER'
        );
      }
    });

    return buildSuccess('User groups updated successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function setUserRoles(
  formData: FormData
): Promise<RbacFormState> {
  const session = await requirePermission(PERMISSIONS.RBAC_UPDATE);

  const raw = {
    userId: formData.get('userId'),
    roleIds: formData.getAll('roleIds').filter((v): v is string => typeof v === 'string'),
  };

  const result = setUserRolesSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { userId, roleIds } = result.data;
  const currentUserId = session.user.id;

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) {
        throw new RbacPolicyError('User not found.', 'RBAC_NOT_FOUND');
      }

      await verifyRoleIdsExist(tx, roleIds);

      // Self-edit guard
      await assertCurrentUserRetainsManagement(tx, currentUserId, userId, {
        proposedRoleIds: roleIds,
      });

      await tx.userRole.deleteMany({ where: { userId } });
      if (roleIds.length) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId, roleId })),
          skipDuplicates: true,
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

    return buildSuccess('User roles updated successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}
import 'server-only';

import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { isAPIError } from 'better-auth/api';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { hasAtLeastOneRbacManager, policyError } from '@/services/rbac-policy';
import { ActionResult } from '@/utils/action-result';
import { buildSuccess, mapErrorToFormState } from '@/utils/action-utils';
import type { RbacFormState } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { createProfileForNewUser } from '@/services/customer-profile-service';
import {
  findUserById,
  verifyGroupIdsExist,
  verifyRoleIdsExist,
  setUserGroupsRecord,
  setUserRolesRecord,
  setUserMembershipsRecord,
} from '@/data/user-rbac-dto';

function serviceError(err: unknown): RbacFormState {
  return mapErrorToFormState(err);
}

export async function setUserGroupsService(params: {
  userId: string;
  groupIds: number[];
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  const currentUserId = perm.data.id;
  const { userId, groupIds } = params;

  try {
    const user = await findUserById(userId);
    if (!user) {
      throw policyError('User not found.', 'RBAC_NOT_FOUND');
    }

    if (!verifyGroupIdsExist(groupIds)) {
      throw policyError(
        'One or more groups were not found.',
        'RBAC_INVALID_ID'
      );
    }

    await prisma.$transaction(async (tx) => {
      const selfEdit = currentUserId === userId;

      if (selfEdit) {
        // For self-edit, project the proposed state and check if the user
        // would retain admin+rbac management.
        const stillManaged = await hasAtLeastOneRbacManager(tx, {
          excludeUserId: currentUserId,
        });
        if (!stillManaged) {
          throw policyError(
            'This change would remove your own admin and RBAC management access. Ask another administrator to make this change.',
            'RBAC_SELF_LOCKOUT'
          );
        }
      }

      await tx.userGroup.deleteMany({ where: { userId } });
      if (groupIds.length) {
        await tx.userGroup.createMany({
          data: groupIds.map((groupId) => ({ userId, groupId })),
          skipDuplicates: true,
        });
      }

      const managed = await hasAtLeastOneRbacManager(tx);
      if (!managed) {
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

export async function setUserRolesService(params: {
  userId: string;
  roleIds: number[];
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  const currentUserId = perm.data.id;
  const { userId, roleIds } = params;

  try {
    const user = await findUserById(userId);
    if (!user) {
      throw policyError('User not found.', 'RBAC_NOT_FOUND');
    }

    if (!verifyRoleIdsExist(roleIds)) {
      throw policyError('One or more roles were not found.', 'RBAC_INVALID_ID');
    }

    await prisma.$transaction(async (tx) => {
      const selfEdit = currentUserId === userId;

      if (selfEdit) {
        const stillManaged = await hasAtLeastOneRbacManager(tx, {
          excludeUserId: currentUserId,
        });
        if (!stillManaged) {
          throw policyError(
            'This change would remove your own admin and RBAC management access. Ask another administrator to make this change.',
            'RBAC_SELF_LOCKOUT'
          );
        }
      }

      await tx.userRole.deleteMany({ where: { userId } });
      if (roleIds.length) {
        await tx.userRole.createMany({
          data: roleIds.map((roleId) => ({ userId, roleId })),
          skipDuplicates: true,
        });
      }

      const managed = await hasAtLeastOneRbacManager(tx);
      if (!managed) {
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

export async function createUserAsAdminService(params: {
  email: string;
  name: string;
  password: string;
  groupIds: number[];
  roleIds: number[];
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  const { email, name, password, groupIds, roleIds } = params;

  let userId: string;

  try {
    const signupResult = await auth.api.signUpEmail({
      body: { email, password, name },
    });

    userId = signupResult.user?.id ?? '';
    if (!userId) {
      const existing = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });
      userId = existing?.id ?? '';
    }

    if (!userId) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Failed to create user account.',
        errors: {},
      };
    }

    await createProfileForNewUser({
      userId,
      fullName: name,
      email,
      phoneNumber: '',
    });

    await prisma.$transaction(async (tx) => {
      if (groupIds.length)
        await tx.group.findMany({
          where: { id: { in: groupIds } },
          select: { id: true },
        });
      if (roleIds.length)
        await tx.role.findMany({
          where: { id: { in: roleIds } },
          select: { id: true },
        });

      await setUserMembershipsRecord(tx, userId, groupIds, roleIds);
    });
  } catch (err) {
    if (isAPIError(err)) {
      return {
        type: ActionResult.VALIDATION,
        message: err.message ?? 'Sign-up failed.',
        errors: {},
      };
    }
    return mapErrorToFormState(err);
  }

  return buildSuccess();
}

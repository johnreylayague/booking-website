'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertCurrentUserRetainsManagement,
  hasAtLeastOneRbacManager,
  policyError,
} from '@/services/rbac-policy';
import type { Prisma } from '@/prisma/generated/prisma/client';
import {
  adminCreateUserSchema,
  setUserGroupsSchema,
  setUserRolesSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  buildSuccess,
  buildValidationError,
  mapErrorToFormState,
} from '@/utils/action-utils';
import { auth } from '@/lib/auth';
import { isAPIError } from 'better-auth/api';
import { createProfile } from '@/data/profile';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { ActionResult } from '@/utils/action-result';

async function verifyGroupIdsExist(
  tx: Prisma.TransactionClient,
  ids: number[]
): Promise<void> {
  if (ids.length === 0) return;
  const found = await tx.group.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  if (found.length !== ids.length) {
    throw policyError('One or more groups were not found.', 'RBAC_INVALID_ID');
  }
}

async function verifyRoleIdsExist(
  tx: Prisma.TransactionClient,
  ids: number[]
): Promise<void> {
  if (ids.length === 0) return;
  const found = await tx.role.findMany({
    where: { id: { in: ids } },
    select: { id: true },
  });
  if (found.length !== ids.length) {
    throw policyError('One or more roles were not found.', 'RBAC_INVALID_ID');
  }
}

export async function setUserGroups(
  formData: FormData
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }
  if (perm.type === ActionResult.UNEXPECTED) {
    return { type: ActionResult.UNEXPECTED, message: perm.message };
  }
  const user = perm.data;

  const raw = {
    userId: formData.get('userId'),
    groupIds: formData
      .getAll('groupIds')
      .filter((v): v is string => typeof v === 'string'),
  };

  const result = setUserGroupsSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { userId, groupIds } = result.data;
  const currentUserId = user.id;

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) {
        throw policyError('User not found.', 'RBAC_NOT_FOUND');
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
        throw policyError(
          'Cannot save: no administrator with RBAC management would remain.',
          'RBAC_LAST_MANAGER'
        );
      }
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function setUserRoles(formData: FormData): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }
  if (perm.type === ActionResult.UNEXPECTED) {
    return { type: ActionResult.UNEXPECTED, message: perm.message };
  }
  const user = perm.data;

  const raw = {
    userId: formData.get('userId'),
    roleIds: formData
      .getAll('roleIds')
      .filter((v): v is string => typeof v === 'string'),
  };

  const result = setUserRolesSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { userId, roleIds } = result.data;
  const currentUserId = user.id;

  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) {
        throw policyError('User not found.', 'RBAC_NOT_FOUND');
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
        throw policyError(
          'Cannot save: no administrator with RBAC management would remain.',
          'RBAC_LAST_MANAGER'
        );
      }
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

/**
 * Admin creates a brand-new user account.
 *
 * Flow:
 *  1. Validate form (email, name, password).
 *  2. `auth.api.signUpEmail` to create the auth user (handles hashing,
 *     unique-email collision, and account row).
 *  3. Create a Profile row matching the public signup pattern.
 *  4. In one transaction, verify submitted groups/roles exist and write
 *     the initial memberships.
 *
 * The user is NOT auto-signed-in (better-auth `autoSignIn: false` in
 * lib/auth.ts) and no verification email is sent (no email transport
 * configured). The admin is expected to share the password out-of-band.
 */
export async function createUserAsAdmin(
  formData: FormData
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  const raw = {
    email: formData.get('email'),
    name: formData.get('name'),
    password: formData.get('password'),
    groupIds: formData
      .getAll('groupIds')
      .filter((v): v is string => typeof v === 'string'),
    roleIds: formData
      .getAll('roleIds')
      .filter((v): v is string => typeof v === 'string'),
  };

  const result = adminCreateUserSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { email, name, password, groupIds, roleIds } = result.data;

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

    await createProfile(userId, {
      fullName: name,
      email,
      phoneNumber: '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    await prisma.$transaction(async (tx) => {
      if (groupIds.length) await verifyGroupIdsExist(tx, groupIds);
      if (roleIds.length) await verifyRoleIdsExist(tx, roleIds);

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

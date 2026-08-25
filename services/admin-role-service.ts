import 'server-only';

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/prisma/generated/prisma/client';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertNotSystemRole,
  hasAtLeastOneRbacManager,
  isSystemRoleSlug,
  policyError,
} from '@/services/rbac-policy';
import { ActionResult } from '@/utils/action-result';
import { buildSuccess, mapErrorToFormState } from '@/utils/action-utils';
import type { RbacFormState } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  createRoleRecord,
  findRoleById,
  updateRoleRecord,
  countUsersWithRole,
  countGroupsWithRole,
  deleteRoleRecord,
  setRolePermissionsRecord,
  findPermissionsByIds,
} from '@/data/role-dto';

function serviceError(err: unknown): RbacFormState {
  return mapErrorToFormState(err);
}

export async function addRoleService(data: {
  slug: string;
  name: string;
  description: string | null;
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    await createRoleRecord(data);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function updateRoleService(
  roleId: number,
  data: { name: string; description: string | null }
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const existing = await findRoleById(roleId);
    if (!existing) {
      throw policyError('Role not found.', 'RBAC_NOT_FOUND');
    }
    await updateRoleRecord(roleId, data);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function deleteRoleService(
  roleId: number
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const existing = await findRoleById(roleId);
    if (!existing) {
      throw policyError('Role not found.', 'RBAC_NOT_FOUND');
    }
    assertNotSystemRole(existing.slug);

    const [userRoleCount, groupRoleCount] = await Promise.all([
      countUsersWithRole(roleId),
      countGroupsWithRole(roleId),
    ]);

    if (userRoleCount > 0 || groupRoleCount > 0) {
      const parts: string[] = [];
      if (userRoleCount > 0)
        parts.push(`${userRoleCount} user${userRoleCount === 1 ? '' : 's'}`);
      if (groupRoleCount > 0)
        parts.push(`${groupRoleCount} group${groupRoleCount === 1 ? '' : 's'}`);
      throw policyError(
        `Cannot delete: this role is currently assigned to ${parts.join(' and ')}.`,
        'RBAC_ROLE_IN_USE'
      );
    }

    await prisma.$transaction(async (tx) => {
      const stillManaged = await hasAtLeastOneRbacManager(tx);
      if (!stillManaged) {
        throw policyError(
          'Cannot delete: no other role grants admin+rbac management. Create another manager first.',
          'RBAC_LAST_MANAGER'
        );
      }
      await tx.role.delete({ where: { id: roleId } });
    });

    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function setRolePermissionsService(params: {
  roleId: number;
  permissionIds: number[];
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  const { roleId, permissionIds } = params;

  try {
    const role = await findRoleById(roleId);
    if (!role) {
      throw policyError('Role not found.', 'RBAC_NOT_FOUND');
    }

    if (permissionIds.length) {
      const found = await findPermissionsByIds(permissionIds);
      if (found.length !== permissionIds.length) {
        throw policyError(
          'One or more permissions were not found.',
          'RBAC_INVALID_ID'
        );
      }
    }

    if (isSystemRoleSlug(role.slug)) {
      await prisma.$transaction(async (tx) => {
        const stillManaged = await hasAtLeastOneRbacManager(tx);
        if (!stillManaged) {
          throw policyError(
            'Cannot save: this system role must keep enough permissions for at least one administrator to manage the system.',
            'RBAC_LAST_MANAGER'
          );
        }
      });
    }

    await setRolePermissionsRecord(roleId, permissionIds);

    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

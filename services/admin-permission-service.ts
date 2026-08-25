import 'server-only';

import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertNotSystemPermission,
  isSystemPermissionKey,
  policyError,
} from '@/services/rbac-policy';
import { ActionResult } from '@/utils/action-result';
import { buildSuccess, mapErrorToFormState } from '@/utils/action-utils';
import type { RbacFormState } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  createPermissionRecord,
  findPermissionById,
  updatePermissionRecord,
  countRolesWithPermission,
  countPagesWithPermission,
  deletePermissionRecord,
} from '@/data/permission-dto';

function serviceError(err: unknown): RbacFormState {
  return mapErrorToFormState(err);
}

export async function addPermissionService(data: {
  resource: string;
  action: string;
  key: string;
}): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  if (isSystemPermissionKey(data.key)) {
    return {
      type: ActionResult.VALIDATION,
      message: `"${data.key}" is a reserved system permission and cannot be created manually.`,
      errors: {},
    };
  }

  try {
    await createPermissionRecord(data);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function updatePermissionService(
  permissionId: number,
  data: { resource: string; action: string; key: string }
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const existing = await findPermissionById(permissionId);
    if (!existing) {
      throw policyError('Permission not found.', 'RBAC_NOT_FOUND');
    }
    assertNotSystemPermission(existing.key);
    assertNotSystemPermission(data.key);

    await updatePermissionRecord(permissionId, data);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

export async function deletePermissionService(
  permissionId: number
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const existing = await findPermissionById(permissionId);
    if (!existing) {
      throw policyError('Permission not found.', 'RBAC_NOT_FOUND');
    }
    assertNotSystemPermission(existing.key);

    const referencedBy = await countRolesWithPermission(permissionId);
    if (referencedBy > 0) {
      throw policyError(
        `Cannot delete: this permission is currently assigned to ${referencedBy} role${referencedBy === 1 ? '' : 's'}.`,
        'RBAC_PERMISSION_IN_USE'
      );
    }

    const referencedByPages = await countPagesWithPermission(permissionId);
    if (referencedByPages > 0) {
      throw policyError(
        `Cannot delete: this permission is required by ${referencedByPages} page${referencedByPages === 1 ? '' : 's'}. Update the page${referencedByPages === 1 ? '' : 's'} first.`,
        'RBAC_PERMISSION_IN_USE_BY_PAGES'
      );
    }

    await deletePermissionRecord(permissionId);
    return buildSuccess();
  } catch (err) {
    return serviceError(err);
  }
}

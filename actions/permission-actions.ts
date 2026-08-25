'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertNotSystemPermission,
  isSystemPermissionKey,
  policyError,
} from '@/services/rbac-policy';
import {
  permissionFormSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  buildSuccess,
  buildValidationError,
  mapErrorToFormState,
} from '@/utils/action-utils';
import { ActionResult } from '@/utils/action-result';
import { ROUTES } from '@/constants/routes-paths';

export async function addPermission(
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
    resource: formData.get('resource'),
    action: formData.get('action'),
    key: formData.get('key'),
  };

  const result = permissionFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;

  // System keys are reserved for code-managed permissions.
  if (isSystemPermissionKey(data.key)) {
    return {
      type: ActionResult.VALIDATION,
      message: `"${data.key}" is a reserved system permission and cannot be created manually.`,
      errors: {},
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      // Insert with explicit key to satisfy the unique constraint
      await tx.permission.create({
        data: {
          resource: data.resource,
          action: data.action,
          key: data.key,
        },
      });
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function updatePermission(
  permissionId: number,
  formData: FormData
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  if (!permissionId) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Missing permission id',
      errors: {},
    };
  }

  const raw = {
    resource: formData.get('resource'),
    action: formData.get('action'),
    key: formData.get('key'),
  };

  const result = permissionFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.permission.findUnique({
        where: { id: permissionId },
        select: { key: true },
      });
      if (!existing) {
        throw policyError('Permission not found.', 'RBAC_NOT_FOUND');
      }
      assertNotSystemPermission(existing.key);
      assertNotSystemPermission(data.key);

      await tx.permission.update({
        where: { id: permissionId },
        data: {
          resource: data.resource,
          action: data.action,
          key: data.key,
        },
      });
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function deletePermission(
  permissionId: number
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  if (!permissionId) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Missing permission id',
      errors: {},
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.permission.findUnique({
        where: { id: permissionId },
        select: { id: true, key: true },
      });
      if (!existing) {
        throw policyError('Permission not found.', 'RBAC_NOT_FOUND');
      }
      assertNotSystemPermission(existing.key);

      const referencedBy = await tx.rolePermission.count({
        where: { permissionId },
      });
      if (referencedBy > 0) {
        throw policyError(
          `Cannot delete: this permission is currently assigned to ${referencedBy} role${referencedBy === 1 ? '' : 's'}.`,
          'RBAC_PERMISSION_IN_USE'
        );
      }

      // Page-reference guard. The FK on page.requiredPermissionId is
      // RESTRICT, so this would fail at the DB anyway, but a pre-check
      // yields a friendly form-state error instead of a raw FK violation.
      const referencedByPages = await tx.page.count({
        where: { requiredPermissionId: existing.id },
      });
      if (referencedByPages > 0) {
        throw policyError(
          `Cannot delete: this permission is required by ${referencedByPages} page${referencedByPages === 1 ? '' : 's'}. Update the page${referencedByPages === 1 ? '' : 's'} first.`,
          'RBAC_PERMISSION_IN_USE_BY_PAGES'
        );
      }

      await tx.permission.delete({ where: { id: permissionId } });
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

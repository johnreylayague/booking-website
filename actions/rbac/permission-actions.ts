'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requireActionPermission } from '@/actions/auth-actions';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertNotSystemPermission,
  isSystemPermissionKey,
  RbacPolicyError,
} from '@/services/rbac-policy';
import { permissionFormSchema, type RbacFormState } from '@/app/(protected)/admin/rbac/_schema/rbac-schema';
import { buildSuccess, buildValidationError, mapErrorToFormState } from './action-utils';
import { ROUTES } from '@/constants/routes-paths';

export async function addPermission(
  formData: FormData
): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_CREATE);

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
      success: false,
      errors: {
        form: [`"${data.key}" is a reserved system permission and cannot be created manually.`],
      },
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

    return buildSuccess('Permission created successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function updatePermission(
  permissionId: number,
  formData: FormData
): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_UPDATE);

  if (!permissionId) {
    return { success: false, errors: { form: ['Missing permission id'] } };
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
        throw new RbacPolicyError('Permission not found.', 'RBAC_NOT_FOUND');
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

    return buildSuccess('Permission updated successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function deletePermission(permissionId: number): Promise<RbacFormState> {
  await requireActionPermission(PERMISSIONS.RBAC_DELETE);

  if (!permissionId) {
    return { success: false, errors: { form: ['Missing permission id'] } };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.permission.findUnique({
        where: { id: permissionId },
        select: { id: true, key: true },
      });
      if (!existing) {
        throw new RbacPolicyError('Permission not found.', 'RBAC_NOT_FOUND');
      }
      assertNotSystemPermission(existing.key);

      const referencedBy = await tx.rolePermission.count({
        where: { permissionId },
      });
      if (referencedBy > 0) {
        throw new RbacPolicyError(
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
        throw new RbacPolicyError(
          `Cannot delete: this permission is required by ${referencedByPages} page${referencedByPages === 1 ? '' : 's'}. Update the page${referencedByPages === 1 ? '' : 's'} first.`,
          'RBAC_PERMISSION_IN_USE_BY_PAGES'
        );
      }

      await tx.permission.delete({ where: { id: permissionId } });
    });

    revalidatePath(ROUTES.ADMIN_RBAC);
    return { success: true, message: 'Permission deleted successfully' };
  } catch (err) {
    return mapErrorToFormState(err);
  }
}
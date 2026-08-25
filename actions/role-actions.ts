'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  assertNotSystemRole,
  hasAtLeastOneRbacManager,
  isSystemRoleSlug,
  policyError,
} from '@/services/rbac-policy';
import {
  roleFormSchema,
  roleEditSchema,
  setRolePermissionsSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import {
  buildSuccess,
  buildValidationError,
  mapErrorToFormState,
} from '@/utils/action-utils';
import { ActionResult } from '@/utils/action-result';

export async function addRole(formData: FormData): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  const raw = {
    slug: formData.get('slug'),
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  };

  const result = roleFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;

  try {
    await prisma.role.create({
      data: {
        slug: data.slug,
        name: data.name,
        description: data.description?.trim() ? data.description : null,
      },
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function updateRole(
  roleId: number,
  formData: FormData
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  if (!roleId) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Missing role id',
      errors: {},
    };
  }

  const raw = {
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  };

  const result = roleEditSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({
        where: { id: roleId },
        select: { slug: true },
      });
      if (!existing) {
        throw policyError('Role not found.', 'RBAC_NOT_FOUND');
      }
      // Slug is immutable; we never accept it on edit.
      // Name/description edits are allowed even on system roles.
      await tx.role.update({
        where: { id: roleId },
        data: {
          name: data.name,
          description: data.description?.trim() ? data.description : null,
        },
      });
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function deleteRole(roleId: number): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  if (!roleId) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Missing role id',
      errors: {},
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.role.findUnique({
        where: { id: roleId },
        select: { slug: true },
      });
      if (!existing) {
        throw policyError('Role not found.', 'RBAC_NOT_FOUND');
      }
      assertNotSystemRole(existing.slug);

      const [userRoleCount, groupRoleCount] = await Promise.all([
        tx.userRole.count({ where: { roleId } }),
        tx.groupRole.count({ where: { roleId } }),
      ]);

      if (userRoleCount > 0 || groupRoleCount > 0) {
        const parts: string[] = [];
        if (userRoleCount > 0)
          parts.push(`${userRoleCount} user${userRoleCount === 1 ? '' : 's'}`);
        if (groupRoleCount > 0)
          parts.push(
            `${groupRoleCount} group${groupRoleCount === 1 ? '' : 's'}`
          );
        throw policyError(
          `Cannot delete: this role is currently assigned to ${parts.join(' and ')}.`,
          'RBAC_ROLE_IN_USE'
        );
      }

      // Guard: if this role was the last carrier of admin+rbac permissions, block.
      // (Computed by checking whether ANY user gets admin+rbac from this role.)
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
    return mapErrorToFormState(err);
  }
}

export async function setRolePermissions(
  formData: FormData
): Promise<RbacFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  const raw = {
    roleId: formData.get('roleId'),
    permissionIds: formData
      .getAll('permissionIds')
      .filter((v): v is string => typeof v === 'string'),
  };

  const result = setRolePermissionsSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { roleId, permissionIds } = result.data;

  try {
    await prisma.$transaction(async (tx) => {
      const role = await tx.role.findUnique({
        where: { id: roleId },
        select: { slug: true },
      });
      if (!role) {
        throw policyError('Role not found.', 'RBAC_NOT_FOUND');
      }

      // Verify every submitted permission exists.
      if (permissionIds.length) {
        const found = await tx.permission.findMany({
          where: { id: { in: permissionIds } },
          select: { id: true },
        });
        if (found.length !== permissionIds.length) {
          throw policyError(
            'One or more permissions were not found.',
            'RBAC_INVALID_ID'
          );
        }
      }

      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (permissionIds.length) {
        await tx.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
          skipDuplicates: true,
        });
      }

      // System role invariant: if this is a system role, ensure it still
      // grants admin+rbac management to at least one user.
      if (isSystemRoleSlug(role.slug)) {
        const stillManaged = await hasAtLeastOneRbacManager(tx);
        if (!stillManaged) {
          throw policyError(
            'Cannot save: this system role must keep enough permissions for at least one administrator to manage the system.',
            'RBAC_LAST_MANAGER'
          );
        }
      }
    });

    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

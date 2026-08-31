'use server';

import { z } from 'zod';
import {
  roleFormSchema,
  roleEditSchema,
  setRolePermissionsSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { buildValidationError } from '@/utils/action-utils';
import {
  addRoleService,
  updateRoleService,
  deleteRoleService,
  setRolePermissionsService,
} from '@/services/admin-role-service';

export async function addRole(formData: FormData): Promise<RbacFormState> {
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
  return addRoleService({
    slug: data.slug,
    name: data.name,
    description: data.description?.trim() ? data.description : null,
  });
}

export async function updateRole(
  roleId: number,
  formData: FormData
): Promise<RbacFormState> {
  if (!roleId) {
    return {
      type: 'validation',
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
  return updateRoleService(roleId, {
    name: data.name,
    description: data.description?.trim() ? data.description : null,
  });
}

export async function deleteRole(roleId: number): Promise<RbacFormState> {
  if (!roleId) {
    return {
      type: 'validation',
      message: 'Missing role id',
      errors: {},
    };
  }

  return deleteRoleService(roleId);
}

export async function setRolePermissions(
  formData: FormData
): Promise<RbacFormState> {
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
  return setRolePermissionsService({ roleId, permissionIds });
}

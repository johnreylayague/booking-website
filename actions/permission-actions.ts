'use server';

import { z } from 'zod';
import {
  permissionFormSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { buildValidationError } from '@/utils/action-utils';
import {
  addPermissionService,
  updatePermissionService,
  deletePermissionService,
} from '@/services/admin-permission-service';

export async function addPermission(
  formData: FormData
): Promise<RbacFormState> {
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
  return addPermissionService({
    resource: data.resource,
    action: data.action,
    key: data.key,
  });
}

export async function updatePermission(
  permissionId: number,
  formData: FormData
): Promise<RbacFormState> {
  if (!permissionId) {
    return {
      type: 'validation',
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
  return updatePermissionService(permissionId, {
    resource: data.resource,
    action: data.action,
    key: data.key,
  });
}

export async function deletePermission(
  permissionId: number
): Promise<RbacFormState> {
  if (!permissionId) {
    return {
      type: 'validation',
      message: 'Missing permission id',
      errors: {},
    };
  }

  return deletePermissionService(permissionId);
}

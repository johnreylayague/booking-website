'use server';

import { z } from 'zod';
import {
  setUserGroupsSchema,
  setUserRolesSchema,
  adminCreateUserSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { buildValidationError } from '@/utils/action-utils';
import {
  setUserGroupsService,
  setUserRolesService,
  createUserAsAdminService,
} from '@/services/admin-user-rbac-service';

export async function setUserGroups(
  formData: FormData
): Promise<RbacFormState> {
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
  return setUserGroupsService({ userId, groupIds });
}

export async function setUserRoles(formData: FormData): Promise<RbacFormState> {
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
  return setUserRolesService({ userId, roleIds });
}

export async function createUserAsAdmin(
  formData: FormData
): Promise<RbacFormState> {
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
  return createUserAsAdminService({ email, name, password, groupIds, roleIds });
}

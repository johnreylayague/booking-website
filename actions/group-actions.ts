'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import {
  groupFormSchema,
  groupEditSchema,
  setGroupRolesSchema,
  setGroupMembersSchema,
  type RbacFormState,
} from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { buildValidationError } from '@/utils/action-utils';
import { ROUTES } from '@/constants/routes-paths';
import {
  addGroupService,
  updateGroupService,
  deleteGroupService,
  setGroupRolesService,
  setGroupMembersService,
} from '@/services/admin-group-service';

export async function addGroup(formData: FormData): Promise<RbacFormState> {
  const raw = {
    slug: formData.get('slug'),
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  };

  const result = groupFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;
  return addGroupService({
    slug: data.slug,
    name: data.name,
    description: data.description?.trim() ? data.description : null,
  });
}

export async function updateGroup(
  groupId: number,
  formData: FormData
): Promise<RbacFormState> {
  if (!groupId) {
    return {
      type: 'validation',
      message: 'Missing group id',
      errors: {},
    };
  }

  const raw = {
    name: formData.get('name'),
    description: formData.get('description') ?? '',
  };

  const result = groupEditSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;
  return updateGroupService(groupId, {
    name: data.name,
    description: data.description?.trim() ? data.description : null,
  });
}

export async function deleteGroup(groupId: number): Promise<RbacFormState> {
  if (!groupId) {
    return {
      type: 'validation',
      message: 'Missing group id',
      errors: {},
    };
  }

  const result = await deleteGroupService(groupId);
  if (result.type === 'success') {
    revalidatePath(ROUTES.ADMIN_RBAC);
  }
  return result;
}

export async function setGroupRoles(
  formData: FormData
): Promise<RbacFormState> {
  const raw = {
    groupId: formData.get('groupId'),
    roleIds: formData
      .getAll('roleIds')
      .filter((v): v is string => typeof v === 'string'),
  };

  const result = setGroupRolesSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { groupId, roleIds } = result.data;
  return setGroupRolesService({ groupId, roleIds });
}

export async function setGroupMembers(
  formData: FormData
): Promise<RbacFormState> {
  const raw = {
    groupId: formData.get('groupId'),
    userIds: formData
      .getAll('userIds')
      .filter((v): v is string => typeof v === 'string'),
  };

  const result = setGroupMembersSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const { groupId, userIds } = result.data;
  return setGroupMembersService({ groupId, userIds });
}

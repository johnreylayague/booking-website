'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/lib/auth/actions';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import {
  pageFormSchema,
  pageUpdateSchema,
  type PageFormState,
} from '@/lib/schemas/page-schema';
import { buildSuccess, buildValidationError, mapErrorToFormState } from './action-utils';

/**
 * Coerce the form's requiredGroupId string to a uuid-or-null for the DB.
 * Empty string is "no gate" and becomes null. The FK with SetNull at the
 * DB level would also coerce '' to null via a violation, but doing it
 * server-side yields a clean validation error instead.
 */
function coerceGroupId(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function assertGroupExists(groupId: string | null): Promise<boolean> {
  if (!groupId) return true;
  const row = await prisma.group.findUnique({
    where: { id: groupId },
    select: { id: true },
  });
  return row !== null;
}

/**
 * Resolve a permission key (e.g. "pages.rbac") to the surrogate id stored
 * in `auth_permission.id`. Returns null for empty input (no gate) or if
 * the key does not exist — the latter case is caught by the caller's
 * "permission does not exist" branch and surfaced as a form error.
 */
async function resolvePermissionId(key: string | null | undefined): Promise<string | null> {
  if (!key) return null;
  const trimmed = key.trim();
  if (trimmed.length === 0) return null;
  const row = await prisma.permission.findUnique({
    where: { key: trimmed },
    select: { id: true },
  });
  return row?.id ?? null;
}

export async function addPage(formData: FormData): Promise<PageFormState> {
  await requirePermission(PERMISSIONS.RBAC_CREATE);

  const raw = {
    pathPattern: formData.get('pathPattern'),
    displayName: formData.get('displayName'),
    description: formData.get('description') ?? '',
    requiredPermission: formData.get('requiredPermission') ?? '',
    requiredGroupId: formData.get('requiredGroupId') ?? '',
    routeType: formData.get('routeType') ?? 'UI',
    parentId: formData.get('parentId') ?? null,
    sortOrder: formData.get('sortOrder') ?? 0,
    isActive: formData.get('isActive') ?? true,
  };

  const result = pageFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;
  const requiredGroupId = coerceGroupId(data.requiredGroupId);

  if (!(await assertGroupExists(requiredGroupId))) {
    return buildValidationError({
      requiredGroupId: ['Selected group no longer exists'],
    });
  }

  const requiredPermissionId = await resolvePermissionId(data.requiredPermission);
  if (data.requiredPermission && data.requiredPermission.length > 0 && !requiredPermissionId) {
    return buildValidationError({
      requiredPermission: ['Permission does not exist'],
    });
  }

  try {
    await prisma.page.create({
      data: {
        pathPattern: data.pathPattern,
        displayName: data.displayName,
        description: data.description?.trim() ? data.description : null,
        requiredPermissionId,
        requiredGroupId,
        routeType: data.routeType,
        parentId: data.parentId ?? null,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      },
    });
    return buildSuccess('Page created successfully');
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function updatePage(
  pageId: string,
  formData: FormData
): Promise<PageFormState> {
  await requirePermission(PERMISSIONS.RBAC_UPDATE);

  if (!pageId) {
    return { success: false, errors: { form: ['Missing page id'] } };
  }

  const raw = {
    displayName: formData.get('displayName'),
    description: formData.get('description') ?? '',
    requiredPermission: formData.get('requiredPermission') ?? '',
    requiredGroupId: formData.get('requiredGroupId') ?? '',
    routeType: formData.get('routeType') ?? 'UI',
    parentId: formData.get('parentId') ?? null,
    sortOrder: formData.get('sortOrder') ?? 0,
    isActive: formData.get('isActive') ?? true,
  };

  const result = pageUpdateSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;
  const requiredGroupId = coerceGroupId(data.requiredGroupId);

  if (!(await assertGroupExists(requiredGroupId))) {
    return buildValidationError({
      requiredGroupId: ['Selected group no longer exists'],
    });
  }

  const requiredPermissionId = await resolvePermissionId(data.requiredPermission);
  if (data.requiredPermission && data.requiredPermission.length > 0 && !requiredPermissionId) {
    return buildValidationError({
      requiredPermission: ['Permission does not exist'],
    });
  }

  try {
    await prisma.page.update({
      where: { id: pageId },
      data: {
        displayName: data.displayName,
        description: data.description?.trim() ? data.description : null,
        requiredPermissionId,
        requiredGroupId,
        routeType: data.routeType,
        parentId: data.parentId ?? null,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
      },
    });
    revalidatePath('/admin/pages');
    return { success: true, message: 'Page updated successfully' };
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function deletePage(pageId: string): Promise<PageFormState> {
  await requirePermission(PERMISSIONS.RBAC_DELETE);

  if (!pageId) {
    return { success: false, errors: { form: ['Missing page id'] } };
  }

  try {
    await prisma.page.delete({ where: { id: pageId } });
    revalidatePath('/admin/pages');
    return { success: true, message: 'Page deleted successfully' };
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

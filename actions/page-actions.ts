'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  pageFormSchema,
  pageUpdateSchema,
  type PageFormState,
} from '@/app/(protected)/admin/pages/_schemas/page-schema';
import {
  buildSuccess,
  buildValidationError,
  mapErrorToFormState,
} from '@/utils/action-utils';
import { ActionResult } from '@/utils/action-result';
import { ROUTES } from '@/constants/routes-paths';

/**
 * Resolve a permission key (e.g. "pages.rbac") to the surrogate id stored
 * in `auth_permission.id`. Returns null for empty input (no gate) or if
 * the key does not exist — the latter case is caught by the caller's
 * "permission does not exist" branch and surfaced as a form error.
 */
async function resolvePermissionId(
  key: string | null | undefined
): Promise<number | null> {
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
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  const raw = {
    pathPattern: formData.get('pathPattern'),
    displayName: formData.get('displayName'),
    description: formData.get('description') ?? '',
    requiredPermission: formData.get('requiredPermission') ?? '',
    routeType: formData.get('routeType') ?? 'UI',
    parentId: formData.get('parentId') ?? null,
    sortOrder: formData.get('sortOrder') ?? 0,
    isActive: formData.get('isActive') ?? true,
    icon: formData.get('icon') ?? '',
  };

  const result = pageFormSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;
  const requiredPermissionId = await resolvePermissionId(
    data.requiredPermission
  );
  if (
    data.requiredPermission &&
    data.requiredPermission.length > 0 &&
    !requiredPermissionId
  ) {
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
        routeType: data.routeType,
        parentId: data.parentId ?? null,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        icon: data.icon?.trim() ? data.icon : null,
      },
    });
    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function updatePage(
  pageId: number,
  formData: FormData
): Promise<PageFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  if (!pageId) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Missing page id',
      errors: {},
    };
  }

  const raw = {
    displayName: formData.get('displayName'),
    description: formData.get('description') ?? '',
    requiredPermission: formData.get('requiredPermission') ?? '',
    routeType: formData.get('routeType') ?? 'UI',
    parentId: formData.get('parentId') ?? null,
    sortOrder: formData.get('sortOrder') ?? 0,
    isActive: formData.get('isActive') ?? true,
    icon: formData.get('icon') ?? '',
  };

  const result = pageUpdateSchema.safeParse(raw);
  if (!result.success) {
    return buildValidationError(z.flattenError(result.error).fieldErrors);
  }

  const data = result.data;
  const requiredPermissionId = await resolvePermissionId(
    data.requiredPermission
  );
  if (
    data.requiredPermission &&
    data.requiredPermission.length > 0 &&
    !requiredPermissionId
  ) {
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
        routeType: data.routeType,
        parentId: data.parentId ?? null,
        sortOrder: data.sortOrder,
        isActive: data.isActive,
        icon: data.icon?.trim() ? data.icon : null,
      },
    });
    revalidatePath(ROUTES.ADMIN_PAGES);
    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

export async function deletePage(pageId: number): Promise<PageFormState> {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: perm.message };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return { type: ActionResult.FORBIDDEN, message: perm.message };
  }

  if (!pageId) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Missing page id',
      errors: {},
    };
  }

  try {
    await prisma.page.delete({ where: { id: pageId } });
    revalidatePath(ROUTES.ADMIN_PAGES);
    return buildSuccess();
  } catch (err) {
    return mapErrorToFormState(err);
  }
}

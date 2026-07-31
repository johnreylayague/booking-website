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

export async function addPage(formData: FormData): Promise<PageFormState> {
  await requirePermission(PERMISSIONS.RBAC_CREATE);

  const raw = {
    pathPattern: formData.get('pathPattern'),
    displayName: formData.get('displayName'),
    description: formData.get('description') ?? '',
    requiredPermission: formData.get('requiredPermission') ?? '',
    requiredUserKind: formData.get('requiredUserKind') ?? '',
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

  try {
    await prisma.page.create({
      data: {
        pathPattern: data.pathPattern,
        displayName: data.displayName,
        description: data.description?.trim() ? data.description : null,
        requiredPermission:
          data.requiredPermission && data.requiredPermission.length > 0
            ? data.requiredPermission
            : null,
        requiredUserKind:
          data.requiredUserKind && data.requiredUserKind.length > 0
            ? data.requiredUserKind
            : null,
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
    requiredUserKind: formData.get('requiredUserKind') ?? '',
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

  try {
    await prisma.page.update({
      where: { id: pageId },
      data: {
        displayName: data.displayName,
        description: data.description?.trim() ? data.description : null,
        requiredPermission:
          data.requiredPermission && data.requiredPermission.length > 0
            ? data.requiredPermission
            : null,
        requiredUserKind:
          data.requiredUserKind && data.requiredUserKind.length > 0
            ? data.requiredUserKind
            : null,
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

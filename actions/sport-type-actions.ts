'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';
import {
  sportTypeInputSchema,
  type SportTypeInput,
  type SportTypeFormState,
  type SportTypeDeleteState,
} from '@/app/(protected)/admin/sport-types/_schemas/sport-type-schema';
import { requirePermission } from '@/services/permission-service';
import {
  findSportTypeIdByUuidForAdmin as findSportTypeIdByUuid,
  createSportTypeForAdmin,
  updateSportTypeForAdmin,
  courtExistsForSportTypeForAdmin as courtExistsForSportType,
  deleteSportTypeForAdmin,
} from '@/services/admin-sport-type-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { ROUTES } from '@/constants/routes-paths';

function isPrismaClientKnownRequestError(
  error: unknown
): error is { code: string; clientVersion: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'clientVersion' in error
  );
}

export async function addSportType(
  data: SportTypeInput
): Promise<SportTypeFormState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: perm.message,
    };
  }

  const parsed = sportTypeInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const sportType = await createSportTypeForAdmin({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
    });

    revalidatePath(ROUTES.ADMIN_SPORT_TYPES);

    return {
      type: ActionResult.SUCCESS,
      data: { uuid: sportType.uuid, name: sportType.name },
      message: `Sport type "${sportType.name}" created.`,
    };
  } catch (error) {
    // P2002 = unique constraint violation on name
    if (isPrismaClientKnownRequestError(error) && error.code === 'P2002') {
      return {
        type: ActionResult.VALIDATION,
        message: 'Please fix the highlighted fields',
        errors: { name: ['A sport type with this name already exists'] },
      };
    }
    console.error('addSportType failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function updateSportType(
  sportTypeUuid: string,
  data: SportTypeInput
): Promise<SportTypeFormState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: perm.message,
    };
  }

  const parsed = sportTypeInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const sportType = await updateSportTypeForAdmin(sportTypeUuid, {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
    });

    revalidatePath(ROUTES.ADMIN_SPORT_TYPES);

    return {
      type: ActionResult.SUCCESS,
      data: { uuid: sportType.uuid, name: sportType.name },
      message: `Sport type "${sportType.name}" updated.`,
    };
  } catch (error) {
    // P2002 = unique constraint violation on name
    if (isPrismaClientKnownRequestError(error) && error.code === 'P2002') {
      return {
        type: ActionResult.VALIDATION,
        message: 'Please fix the highlighted fields',
        errors: { name: ['A sport type with this name already exists'] },
      };
    }
    console.error('updateSportType failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function deleteSportType(
  sportTypeUuid: string
): Promise<SportTypeDeleteState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: perm.message,
    };
  }

  try {
    // Pre-check: refuse if any court references this sport type
    const sportType = await findSportTypeIdByUuid(sportTypeUuid);
    if (!sportType) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Sport type not found',
      };
    }
    const courtExists = await courtExistsForSportType(sportType.id);

    if (courtExists) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Cannot delete sport type with existing courts',
        errors: {
          form: [
            'This sport type is assigned to one or more courts and cannot be deleted.',
          ],
        },
      };
    }

    await deleteSportTypeForAdmin(sportTypeUuid);

    revalidatePath(ROUTES.ADMIN_SPORT_TYPES);

    return {
      type: ActionResult.SUCCESS,
      data: { uuid: sportTypeUuid },
      message: 'Sport type deleted.',
    };
  } catch (error) {
    console.error('deleteSportType failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

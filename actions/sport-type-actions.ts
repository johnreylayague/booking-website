'use server';

import { prisma } from '@/lib/prisma';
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

async function getSportTypeId(uuid: string): Promise<number | null> {
  const sportType = await prisma.sportType.findUnique({ where: { uuid } });
  return sportType?.id ?? null;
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
    const sportType = await prisma.sportType.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      },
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
    const sportType = await prisma.sportType.update({
      where: { uuid: sportTypeUuid },
      data: {
        name: parsed.data.name,
        description: parsed.data.description ?? null,
      },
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
    const sportTypeId = await getSportTypeId(sportTypeUuid);
    if (sportTypeId === null) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Sport type not found',
      };
    }
    const courtExists = await prisma.court.findFirst({
      where: { sportTypeId },
    });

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

    await prisma.sportType.delete({
      where: { uuid: sportTypeUuid },
    });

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

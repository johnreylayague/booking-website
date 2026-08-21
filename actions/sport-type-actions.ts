'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import {
  sportTypeInputSchema,
  type SportTypeInput,
  type SportTypeFormState,
  type SportTypeDeleteState,
} from '@/app/(protected)/admin/sport-types/_schema/sport-type-schema';
import { requireAuth } from '@/actions/auth-actions';
import { ROUTES } from '@/constants/routes-paths';

async function getSportTypeDbId(uuid: string): Promise<number> {
  const sportType = await prisma.sportType.findUnique({ where: { uuid } });
  if (!sportType) throw new Error('Sport type not found');
  return sportType.id;
}

export async function addSportType(
  data: SportTypeInput
): Promise<SportTypeFormState> {
  await requireAuth();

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
      sportType: { uuid: sportType.uuid, name: sportType.name },
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: error.message,
      };
    }
    // P2002 = unique constraint violation on name
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 'P2002'
    ) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Please fix the highlighted fields',
        errors: { name: ['A sport type with this name already exists'] },
      };
    }
    console.error('addSportType failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function updateSportType(
  sportTypeUuid: string,
  data: SportTypeInput
): Promise<SportTypeFormState> {
  await requireAuth();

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
      sportType: { uuid: sportType.uuid, name: sportType.name },
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: error.message,
      };
    }
    // P2002 = unique constraint violation on name
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 'P2002'
    ) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Please fix the highlighted fields',
        errors: { name: ['A sport type with this name already exists'] },
      };
    }
    console.error('updateSportType failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function deleteSportType(
  sportTypeUuid: string
): Promise<SportTypeDeleteState> {
  await requireAuth();

  try {
    // Pre-check: refuse if any court references this sport type
    const sportTypeDbId = await getSportTypeDbId(sportTypeUuid);
    const courtExists = await prisma.court.findFirst({
      where: { sportTypeId: sportTypeDbId },
    });

    if (courtExists) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Cannot delete sport type with existing courts',
        errors: { form: ['This sport type is assigned to one or more courts and cannot be deleted.'] },
      };
    }

    await prisma.sportType.delete({
      where: { uuid: sportTypeUuid },
    });

    revalidatePath(ROUTES.ADMIN_SPORT_TYPES);

    return { type: ActionResult.SUCCESS, uuid: sportTypeUuid };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: error.message,
      };
    }
    console.error('deleteSportType failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

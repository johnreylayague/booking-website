'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { operatingHoursFormSchema } from '@/lib/schemas/operating-hours-schema';
import { requireAuth } from '@/actions/auth-actions';
import { ActionResult, type BaseActionResult } from '@/lib/utils/action-result';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';

export async function updateOperatingHours(
  uuid: string,
  formData: FormData
): Promise<BaseActionResult<Record<string, string[]>>> {
  await requireAuth();

  const rawData = {
    courtUuid: formData.get('courtUuid'),
    // FormData stores all values as strings — coerce to number for Zod validation
    dayOfWeek: Number(formData.get('dayOfWeek')),
    openTime: formData.get('openTime'),
    closeTime: formData.get('closeTime'),
    closed: formData.get('closed') === 'true',
  };

  const result = operatingHoursFormSchema.safeParse(rawData);

  if (!result.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(result.error).fieldErrors,
    };
  }

  const data = result.data;

  const court = await prisma.court.findUnique({
    where: { uuid: data.courtUuid },
    select: { id: true },
  });

  if (!court) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Court not found',
      errors: { courtUuid: ['Court not found'] },
    };
  }

  try {
    await prisma.operatingHours.update({
      where: { uuid },
      data: {
        courtId: court.id,
        dayOfWeek: data.dayOfWeek,
        // Parse as PHT (trailing "+08:00"). @db.Time values are read back with
        // getHourPht() in data/dto-helpers.ts:28, so a local-time parse would
        // store every edit shifted by the machine's UTC offset.
        openTime: new Date(`1970-01-01T${data.openTime}:00+08:00`),
        closeTime: new Date(`1970-01-01T${data.closeTime}:00+08:00`),
        closed: data.closed,
      },
    });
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
    console.error('updateOperatingHours failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }

  revalidatePath('/admin/operating-hours');
  revalidatePath('/cashier/pos');
  revalidatePath('/cashier/bookings');

  return { type: ActionResult.SUCCESS };
}

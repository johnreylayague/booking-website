'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  operatingHoursFormSchema,
  type OperatingHoursFormState,
} from '@/lib/schemas/operating-hours-schema';
import { requireAuth } from '@/actions/auth-actions';
import { Prisma } from '@/prisma/generated/prisma/client';

export async function addOperatingHours(
  formData: FormData
): Promise<OperatingHoursFormState> {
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
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  const court = await prisma.court.findUnique({
    where: { uuid: data.courtUuid },
    select: { id: true },
  });

  if (!court) {
    return { errors: { courtUuid: ['Court not found'] } };
  }

  try {
    await prisma.operatingHours.create({
      data: {
        courtId: court.id,
        dayOfWeek: data.dayOfWeek,
        openTime: new Date(`1970-01-01T${data.openTime}:00`),
        closeTime: new Date(`1970-01-01T${data.closeTime}:00`),
        closed: data.closed,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return {
        errors: {
          form: ['Operating hours for this court and day already exist'],
        },
      };
    }
    console.error('Add operating hours failed:', error);
    return {
      errors: { form: ['An error occurred. Please try again.'] },
    };
  }

  revalidatePath('/admin/operating-hours');

  return { message: 'Operating hours created successfully', success: true };
}

export async function updateOperatingHours(
  uuid: string,
  formData: FormData
): Promise<OperatingHoursFormState> {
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
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  const court = await prisma.court.findUnique({
    where: { uuid: data.courtUuid },
    select: { id: true },
  });

  if (!court) {
    return { errors: { courtUuid: ['Court not found'] } };
  }

  try {
    await prisma.operatingHours.update({
      where: { uuid },
      data: {
        courtId: court.id,
        dayOfWeek: data.dayOfWeek,
        openTime: new Date(`1970-01-01T${data.openTime}:00`),
        closeTime: new Date(`1970-01-01T${data.closeTime}:00`),
        closed: data.closed,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return {
        errors: {
          form: ['Operating hours for this court and day already exist'],
        },
      };
    }
    console.error('Update operating hours failed:', error);
    return {
      errors: { form: ['An error occurred. Please try again.'] },
    };
  }

  revalidatePath('/admin/operating-hours');

  return { message: 'Operating hours updated successfully', success: true };
}

export async function deleteOperatingHours(
  uuid: string
): Promise<{ success: true; message: string }> {
  await requireAuth();

  await prisma.operatingHours.delete({
    where: { uuid },
  });

  revalidatePath('/admin/operating-hours');

  return { success: true, message: 'Operating hours deleted successfully' };
}

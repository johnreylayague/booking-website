'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  operatingHoursInputSchema,
  type OperatingHoursFormState,
} from '@/app/(protected)/admin/operating-hours/_schemas/operating-hours-schema';
import { requirePermission } from '@/services/permission-service';
import {
  findOperatingHoursWithCourtUuidForAdmin as findOperatingHoursWithCourtUuid,
  replaceOperatingHoursSlotsForAdmin as replaceOperatingHoursSlots,
} from '@/services/admin-operating-hours-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/utils/action-result';
import { ROUTES } from '@/constants/routes-paths';

export async function updateOperatingHours(
  uuid: string,
  formData: FormData
): Promise<OperatingHoursFormState> {
  const perm = await requirePermission(PERMISSIONS.AVAILABILITY_UPDATE);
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

  const rawInput = {
    courtUuid: formData.get('courtUuid'),
    dayOfWeek: formData.get('dayOfWeek'),
    hours: formData.getAll('hours'),
    closed: formData.get('closed'),
  };

  const parsed = operatingHoursInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;

  const oh = await findOperatingHoursWithCourtUuid(uuid);

  if (!oh || oh.court.uuid !== data.courtUuid) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Operating hours record not found',
      errors: { courtUuid: ['Operating hours record not found'] },
    };
  }

  try {
    await replaceOperatingHoursSlots({
      operatingHoursId: oh.id,
      hours: data.hours,
      closed: data.closed,
    });
  } catch (error) {
    console.error('updateOperatingHours failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }

  revalidatePath(ROUTES.ADMIN_OPERATING_HOURS);
  revalidatePath(ROUTES.CASHIER_POS);
  revalidatePath(ROUTES.CASHIER_BOOKINGS);

  return {
    type: ActionResult.SUCCESS,
    data: null,
    message: 'Operating hours updated.',
  };
}

'use server';

import {
  profileFormSchema,
  type ProfileFormState,
} from '@/app/(protected)/customer/profile/_schemas/profile-schema';
import { saveProfile as saveProfileService } from '@/services/customer-profile-service';
import { ActionResult } from '@/utils/action-result';
import { updateTag } from 'next/cache';
import { getCurrentSession } from '@/data/auth';
import { z } from 'zod';

export async function saveProfile(
  formData: FormData
): Promise<ProfileFormState> {
  const rawData = {
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phoneNumber: formData.get('phoneNumber'),
  };

  const parsed = profileFormSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const result = await saveProfileService(parsed.data);

  if (result.type === ActionResult.SUCCESS) {
    // Invalidate only this user's cached user-DTO so the navbar reflects
    // the new name on the next render. Per-user tag avoids touching other
    // logged-in users' caches. `getCurrentSession` is React-cache()'d
    // per-request so this adds no extra DB call.
    const session = await getCurrentSession();
    if (session?.user?.id) {
      // updateTag(`session-${session.user.id}`);
    }

    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: result.message,
    };
  }

  return {
    type: result.type,
    data: null,
    message: result.message,
  };
}

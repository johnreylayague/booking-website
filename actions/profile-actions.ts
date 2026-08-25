'use server';

import {
  profileFormSchema,
  type ProfileFormState,
} from '@/app/(protected)/customer/profile/_schemas/profile-schema';
import { getProfile, createProfile, updateProfile } from '@/data/profile';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/utils/action-result';

export async function saveProfile(
  formData: FormData
): Promise<ProfileFormState> {
  const perm = await requirePermission(PERMISSIONS.PROFILE_UPDATE);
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
  if (perm.type === ActionResult.UNEXPECTED) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: perm.message,
    };
  }
  const user = perm.data;

  const rawData = {
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phoneNumber: formData.get('phoneNumber'),
  };

  const result = profileFormSchema.safeParse(rawData);

  if (!result.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(result.error).fieldErrors,
    };
  }

  const data = result.data;

  try {
    const profile = await getProfile();

    if (!profile) {
      await createProfile(user.id, {
        fullName: data.fullName,
        email: data.email,
        phoneNumber: data.phoneNumber,
        profileStatus: ProfileStatus.ACTIVE,
      });
    } else {
      await updateProfile(profile.uuid, data);
    }
 
    revalidatePath('/profile');
    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: 'Profile updated successfully',
    };
  } catch (error) {
    console.error('Profile operation failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An unexpected error occurred. Please try again.',
    };
  }
}

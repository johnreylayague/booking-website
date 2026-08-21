'use server';

import { prisma } from '@/lib/prisma';
import { profileFormSchema, type ProfileFormState } from '@/app/(protected)/customer/profile/_schema/profile-schema';
import { getProfile, createProfile, updateProfile } from '@/data/profile';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { requireAuth } from '@/actions/auth-actions';

export async function saveProfile(
  _prevState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  const user = await requireAuth();

  const rawData = {
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phoneNumber: formData.get('phoneNumber'),
  };

  const result = profileFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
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
    return { message: 'Profile updated successfully', success: true };
  } catch (error) {
    console.error('Profile operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}

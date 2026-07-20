'use server';

import { prisma } from '@/lib/prisma';
import { profileFormSchema, type ProfileFormState } from '@/lib/schemas/profile-schema';
import { getProfile, createProfile, updateProfile } from '@/lib/queries/profile';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

export async function saveProfile(
  _prevState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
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
    let profile = await getProfile();

    if (!profile) {
      // Fetch the "active" profile status to get its id
      const activeStatus = await prisma.profileStatus.findUnique({
        where: { name: 'active' },
      });

      if (!activeStatus) {
        return { errors: { form: ['Active profile status not found. Please contact support.'] } };
      }

      await createProfile({
        ...data,
        profileStatusId: activeStatus.id,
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

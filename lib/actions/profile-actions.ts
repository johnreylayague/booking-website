'use server';

import { prisma } from '@/lib/prisma';
import { profileFormSchema, type ProfileFormState } from '@/lib/schemas/profile-schema';
import { getProfile, createProfile, updateProfile } from '@/lib/queries/profile';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';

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

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { errors: { form: ['Not authenticated'] } };
  }

  try {
    let profile = await getProfile();

    if (!profile) {
      await createProfile(session.user.id, {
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

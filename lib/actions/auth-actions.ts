'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  loginSchema,
  signupSchema,
  type AuthFormState,
} from '@/lib/schemas/auth-schema';
import { createProfile } from '@/lib/queries/profile';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';

export async function signup(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get('email'),
    password: formData.get('password'),
    name: formData.get('name'),
    phone: formData.get('phone'),
  };

  const result = signupSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const { email, password, name, phone } = result.data;

  try {
    // Check if email already exists in Profile table (unique constraint)
    const existingProfile = await prisma.profile.findUnique({
      where: { email },
    });
    if (existingProfile) {
      return { errors: { email: ['Email already exists'] } };
    }

    await auth.api.signUpEmail({
      body: { email, password, name },
    });

    // Create Profile after successful sign-up
    // Follows court-actions.ts pattern: use query helper from lib/queries/profile
    await createProfile({
      fullName: name,
      email,
      phoneNumber: phone || '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    revalidatePath('/');
    return { message: 'Account created successfully', success: true };
  } catch (error) {
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}

export async function login(formData: FormData): Promise<AuthFormState> {
  const rawData = {
    email: formData.get('email'),
    password: formData.get('password'),
  };

  const result = loginSchema.safeParse(rawData);
  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const { email, password } = result.data;

  try {
    const response = await auth.api.signInEmail({
      body: { email, password },
    });
  } catch (error) {
    console.error('Login failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }

  revalidatePath('/');
  return { message: 'Logged in successfully', success: true };
}

export async function logout(): Promise<void> {
  const session = await auth.api.signOut({
    headers: await headers(),
  });

  revalidatePath('/');
}

export async function getSession() {
  return await auth.api.getSession({
    headers: await headers(),
  });
}

'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  loginSchema,
  signupSchema,
  type LoginState,
  type SignupState,
  type LoginErrors,
  type SignupErrors,
} from '@/lib/schemas/auth-schema';
import { createProfile } from '@/lib/queries/profile';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { isAPIError } from 'better-auth/api';

export async function signup(formData: FormData): Promise<SignupState> {
  const rawData = {
    email: formData.get('email'),
    password: formData.get('password'),
    name: formData.get('name'),
    phone: formData.get('phone'),
  };

  const result = signupSchema.safeParse(rawData);

  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors as Partial<
        Record<SignupErrors, string[]>
      >,
    };
  }

  const { email, password, name, phone } = result.data;

  try {
    // Check if email already exists in User table (unique constraint)
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return {
        errors: {
          email: ['Email already exists'],
        },
      };
    }

    const user = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name,
      },
    });

    // Create Profile after successful sign-up
    await createProfile(user.user.id, {
      fullName: name,
      email,
      phoneNumber: phone || '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    revalidatePath('/');

    return {
      message: 'Account created successfully',
      success: true,
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Signup failed:', {
        message: error.message,
        status: error.status,
      });

      return {
        errors: {
          form: [error.message],
        },
      };
    }

    console.error('Unexpected signup error:', error);

    return {
      errors: {
        form: ['An unexpected error occurred. Please try again.'],
      },
    };
  }
}

export async function login(formData: FormData): Promise<LoginState> {
  const rawData = {
    email: formData.get('email'),
    password: formData.get('password'),
  };

  const result = loginSchema.safeParse(rawData);

  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors as Partial<
        Record<LoginErrors, string[]>
      >,
    };
  }

  const { email, password } = result.data;

  try {
    await auth.api.signInEmail({
      body: {
        email,
        password,
      },
    });

    revalidatePath('/', 'layout');

    return {
      message: 'Logged in successfully',
      success: true,
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Login failed:', {
        message: error.message,
        status: error.status,
      });

      return {
        errors: {
          form: [error.message],
        },
      };
    }

    console.error('Unexpected login error:', error);

    return {
      errors: {
        form: ['An unexpected error occurred. Please try again.'],
      },
    };
  }
}

export async function logout(): Promise<void> {
  try {
    await auth.api.signOut({
      headers: await headers(),
    });

    revalidatePath('/');
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Logout failed:', {
        message: error.message,
        status: error.status,
      });

      return;
    }

    console.error('Unexpected logout error:', error);
  }
}

export async function getSession() {
  try {
    return await auth.api.getSession({
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Get session failed:', {
        message: error.message,
        status: error.status,
      });

      return null;
    }

    console.error('Unexpected getSession error:', error);

    return null;
  }
}

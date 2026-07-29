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
    // Use Better Auth for user creation
    const userResult = await auth.api.signUpEmail({
      body: {
        email,
        password,
        name,
      },
    });

    // Better Auth may not return user directly — fetch via email if needed
    const user = userResult.user ?? (await prisma.user.findUnique({ where: { email } }));

    if (!user) {
      return {
        errors: {
          form: ['Failed to create user'],
        },
      };
    }

    // Create Profile after successful sign-up
    await createProfile(user.id, {
      fullName: name,
      email,
      phoneNumber: phone || '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    // Assign to Customers group idempotently (upsert — safe to retry)
    const customersGroup = await prisma.group.findUnique({
      where: { slug: 'customers' },
    });

    if (customersGroup) {
      await prisma.userGroup.upsert({
        where: {
          userId_groupId: {
            userId: user.id,
            groupId: customersGroup.id,
          },
        },
        update: {},
        create: {
          userId: user.id,
          groupId: customersGroup.id,
        },
      });
    }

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

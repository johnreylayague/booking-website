'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  UnexpectedResult,
} from '@/utils/action-result';
import {
  loginSchema,
  signupSchema,
  type LoginFormData,
  type LoginFieldErrors,
  type SignupFormData,
  type SignupFieldErrors,
} from '@/app/(public)/auth/_schemas/auth-schema';
import { ActionResult } from '@/utils/action-result';
import { isAPIError } from 'better-auth/api';
import { setupCustomerProfileForSignup as setupCustomerProfile } from '@/services/customer-profile-service';

// SignupFormState — declared locally for visibility (mirrors LoginFormState pattern)
type SignupFormState =
  | SuccessResult<null>
  | ValidationResult<SignupFieldErrors>
  | UnauthorizedResult
  | UnexpectedResult;

export async function signup(data: SignupFormData): Promise<SignupFormState> {
  const parsed = signupSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { email, password, name, phone } = parsed.data;

  // Tracks the better-auth user so a later failure can roll it back.
  let userId: string | null = null;

  try {
    const userResult = await auth.api.signUpEmail({
      body: { email, password, name },
    });
    userId = userResult.user?.id ?? null;
  } catch (error) {
    if (isAPIError(error)) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: error.message,
      };
    }
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An unexpected error occurred. Please try again.',
    };
  }

  if (!userId) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Failed to create user. Please try again.',
    };
  }

  // better-auth returns a synthetic user (fake id, no DB row) when the email is
  // already taken — anti-enumeration. Surface it as a field error instead.
  const realUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!realUser) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Email already registered',
      errors: { email: ['Email already registered'] },
    };
  }

  let profileFailed = false;

  try {
    await setupCustomerProfile(userId, {
      fullName: name,
      email,
      phoneNumber: phone || '',
    });
  } catch (error) {
    profileFailed = true;
  }

  if (profileFailed) {
    // Roll back the better-auth user; cascade removes its account row.
    try {
      await prisma.user.delete({ where: { id: userId } });
    } catch {
      // Best-effort cleanup — never mask the original failure.
    }

    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Failed to create account. Please try again.',
    };
  }

  return {
    type: ActionResult.SUCCESS,
    data: null,
    message: 'Account created.',
  };
}

// LoginFormState — placed at top of function for visibility
type LoginFormState =
  | SuccessResult<null>
  | ValidationResult<LoginFieldErrors>
  | UnauthorizedResult
  | UnexpectedResult;

export async function login(data: LoginFormData): Promise<LoginFormState> {
  const parsed = loginSchema.safeParse(data);

  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await auth.api.signInEmail({
      body: parsed.data,
    });
    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: 'Logged in.',
    };
  } catch (error) {
    if (isAPIError(error)) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: error.message,
      };
    }
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An unexpected error occurred. Please try again.',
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
      return;
    }
  }
}

'use server';

import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  UnexpectedResult,
  ActionResult,
} from '@/utils/action-result';
import {
  loginSchema,
  signupSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  type LoginFormData,
  type LoginFieldErrors,
  type SignupFormData,
  type SignupFieldErrors,
  type ForgotPasswordState,
  type ResetPasswordState,
  type ForgotPasswordErrors,
  type ResetPasswordErrors,
} from '@/app/(public)/auth/_schemas/auth-schema';
import { isAPIError } from 'better-auth/api';
import { setupCustomerProfile } from '@/data/auth';
import { findUserById, deleteUserById } from '@/data/auth';
import { can } from '@/services/permission-service';
import {
  PORTAL_ACCESS_PERMISSIONS,
  PORTAL_LABELS,
  type PortalRole,
} from '@/constants/auth-permissions';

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
  const realUser = await findUserById(userId);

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
  } catch {
    profileFailed = true;
  }

  if (profileFailed) {
    // Roll back the better-auth user; cascade removes its account row.
    try {
      await deleteUserById(userId);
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

export async function login(
  data: LoginFormData,
  portal?: PortalRole
): Promise<LoginFormState> {
  const parsed = loginSchema.safeParse(data);

  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const signInResult = await auth.api.signInEmail({
      body: parsed.data,
    });

    const userId = signInResult?.user?.id;
    if (!userId) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Failed to retrieve user session after login.',
      };
    }

    if (portal) {
      const hasAccess = await can(
        userId,
        PORTAL_ACCESS_PERMISSIONS[portal]
      );

      if (!hasAccess) {
        await auth.api.signOut({
          headers: await headers(),
        });

        return {
          type: ActionResult.UNAUTHORIZED,
          data: null,
          message: `This account does not have access to the ${PORTAL_LABELS[portal]} portal.`,
        };
      }
    }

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

export async function logout(
  redirectTo?: string | FormData
): Promise<void> {
  try {
    await auth.api.signOut({
      headers: await headers(),
    });

    revalidatePath('/');
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Sign out API error:', error);
    } else {
      console.error('Sign out error:', error);
    }
  }

  const destination =
    typeof redirectTo === 'string' && redirectTo.trim().length > 0
      ? redirectTo
      : '/';

  redirect(destination);
}

export async function forgotPassword(
  formData: FormData
): Promise<ForgotPasswordState> {
  const rawData = {
    email: formData.get('email'),
  };

  const result = forgotPasswordSchema.safeParse(rawData);

  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors as Partial<
        Record<ForgotPasswordErrors, string[]>
      >,
    };
  }

  const { email } = result.data;

  try {
    await auth.api.requestPasswordReset({
      body: {
        email,
        redirectTo: '/auth/reset-password',
      },
    });

    // Always return success — never leak which emails are registered.
    return {
      message:
        'If an account exists for that email, a reset link has been sent.',
      success: true,
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Forgot password failed:', {
        message: error.message,
        status: error.status,
      });
    } else {
      console.error('Unexpected forgot password error:', error);
    }

    return {
      errors: {
        form: ['Something went wrong. Please try again.'],
      },
    };
  }
}

export async function resetPassword(
  formData: FormData
): Promise<ResetPasswordState> {
  const rawData = {
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  };

  const result = resetPasswordSchema.safeParse(rawData);

  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors as Partial<
        Record<ResetPasswordErrors, string[]>
      >,
    };
  }

  const token = formData.get('token');

  if (typeof token !== 'string' || token.length === 0) {
    return {
      errors: {
        form: ['Missing or invalid reset token. Please request a new link.'],
      },
    };
  }

  const { password } = result.data;

  try {
    await auth.api.resetPassword({
      body: {
        newPassword: password,
        token,
      },
    });

    return {
      message:
        'Password reset successfully. You can now log in with your new password.',
      success: true,
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Reset password failed:', {
        message: error.message,
        status: error.status,
      });

      return {
        errors: {
          form: [error.message ?? 'Invalid or expired reset link.'],
        },
      };
    }

    console.error('Unexpected reset password error:', error);

    return {
      errors: {
        form: ['Something went wrong. Please try again.'],
      },
    };
  }
}

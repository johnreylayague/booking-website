'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import {
  loginSchema,
  signupSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  type LoginState,
  type SignupState,
  type ForgotPasswordState,
  type ResetPasswordState,
  type LoginErrors,
  type SignupErrors,
  type ForgotPasswordErrors,
  type ResetPasswordErrors,
} from '@/lib/schemas/auth-schema';
import { createProfile } from '@/lib/queries/profile';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { isAPIError } from 'better-auth/api';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { can } from '@/services/permission-service';
import { FORBIDDEN_PATH } from '@/constants/routes';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import type { PermissionString } from '@/lib/auth/permissions-seed';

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
    const profile = await createProfile(user.id, {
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

      // Mirror the group on Profile so search-by-group-filter works for the
      // cashier flow. Profile.groupId is the new single source of truth.
      await prisma.profile.update({
        where: { uuid: profile.uuid },
        data: { groupId: customersGroup.id },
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

export async function forgotPassword(formData: FormData): Promise<ForgotPasswordState> {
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
      message: 'If an account exists for that email, a reset link has been sent.',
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

export async function resetPassword(formData: FormData): Promise<ResetPasswordState> {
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
      message: 'Password reset successfully. You can now log in with your new password.',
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

// ─────────────────────────────────────────────────────────────────────────────
// Auth gates (moved from lib/auth/actions.ts to lib/actions/ to align with
// the DTO pattern's `lib/actions/[name]-actions.ts` convention).
//
// These are called from server components and other server actions to enforce
// auth. They redirect on deny. They are NOT Prisma queries — they delegate to
// `@/data/auth` and `@/data/permissions-dto`.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get current session user. Redirects to /auth/login if not authenticated.
 * Returns the slim `SessionUserDTO` ({ id, email, name }).
 *
 * NOTE: The generic `/auth/login` redirect remains because `requireAuth` is
 * called from server actions that have no path-prefix context. Per-prefix
 * route gates (e.g. `app/(protected)/layout.tsx`) use `loginRouteFor()`
 * from `@/constants/routes` instead.
 */
export async function requireAuth(): Promise<SessionUserDTO> {
  const user = await getSessionUserDTO();
  if (!user) {
    redirect('/auth/login');
  }
  return user;
}

/**
 * Require a specific permission. Redirects to /forbidden if denied.
 * Use this in server actions and page components.
 */
export async function requireActionPermission(perm: PermissionString) {
  const user = await requireAuth();
  const allowed = await can(user.id, perm);
  if (!allowed) {
    redirect(FORBIDDEN_PATH);
  }
  return user;
}

/**
 * Require admin access (admin.access permission).
 * Convenience wrapper — use PERMISSIONS.ADMIN_ACCESS for type safety.
 */
export async function requireAdmin() {
  return requireActionPermission(PERMISSIONS.ADMIN_ACCESS);
}

/**
 * Require staff access (staff.access permission).
 * Convenience wrapper — use PERMISSIONS.STAFF_ACCESS for type safety.
 */
export async function requireStaff() {
  return requireActionPermission(PERMISSIONS.STAFF_ACCESS);
}

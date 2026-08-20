'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { email, z } from 'zod';
import {
  SuccessResult,
  ValidationResult,
  UnauthorizedResult,
  UnexpectedResult,
} from '@/lib/utils/action-result';
import {
  loginSchema,
  signupSchema,
  type LoginFormData,
  type LoginFieldErrors,
  type SignupFormData,
  type SignupFieldErrors,
  type SignupFormState,
} from '@/lib/schemas/auth-schema';
import { ActionResult } from '@/lib/utils/action-result';
import { createProfile } from '@/lib/queries/profile';
import { ProfileStatus } from '@/prisma/generated/prisma/enums';
import { isAPIError } from 'better-auth/api';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { can } from '@/services/permission-service';
import { FORBIDDEN_PATH } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';

export async function signup(data: SignupFormData): Promise<SignupFormState> {
  const parsed = signupSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors as SignupFieldErrors,
    };
  }

  const { email, password, name, phone } = parsed.data;

  try {
    const userResult = await auth.api.signUpEmail({
      body: { email, password, name },
    });

    const user =
      userResult.user ?? (await prisma.user.findUnique({ where: { email } }));

    if (!user) {
      console.error('Signup: Better Auth returned no user');
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Failed to create user. Please try again.',
      };
    }

    const profile = await createProfile(user.id, {
      fullName: name,
      email,
      phoneNumber: phone || '',
      profileStatus: ProfileStatus.ACTIVE,
    });

    const customersGroup = await prisma.group.findUnique({
      where: { slug: 'customers' },
    });

    if (customersGroup) {
      await prisma.userGroup.upsert({
        where: {
          userId_groupId: { userId: user.id, groupId: customersGroup.id },
        },
        update: {},
        create: { userId: user.id, groupId: customersGroup.id },
      });

      await prisma.profile.update({
        where: { uuid: profile.uuid },
        data: { groupId: customersGroup.id },
      });
    }

    return {
      type: ActionResult.SUCCESS,
      data: {},
      message: 'Account created.',
    };
  } catch (error) {
    if (isAPIError(error)) {
      console.error('Signup failed:', {
        message: error.message,
        status: error.status,
      });
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: error.message,
      };
    }
    console.error('Unexpected signup error:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An unexpected error occurred. Please try again.',
    };
  }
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
      console.error('Logout failed:', {
        message: error.message,
        status: error.status,
      });

      return;
    }

    console.error('Unexpected logout error:', error);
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
export async function requireActionPermission(perm: string) {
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

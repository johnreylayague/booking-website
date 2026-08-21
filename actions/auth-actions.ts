'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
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
} from '@/app/(public)/auth/_schema/auth-schema';
import { ActionResult } from '@/lib/utils/action-result';
import { isAPIError } from 'better-auth/api';
import {
  getSessionUserDTO,
  type SessionUserDTO,
  setupCustomerProfile,
} from '@/data/auth';
import { can } from '@/services/permission-service';
import { FORBIDDEN_PATH } from '@/constants/routes';
import { ROUTES } from '@/constants/routes-paths';
import { PERMISSIONS } from '@/constants/permissions';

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
    redirect(ROUTES.AUTH_LOGIN);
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

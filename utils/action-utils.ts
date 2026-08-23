// NOTE: no `'use server'` directive here — this file only exports
// helper functions used by the RBAC server actions, not actions
// themselves. The `'use server'` files import these helpers and
// remain the only server-action endpoints.

import 'server-only';
import { revalidatePath } from 'next/cache';
import type { RbacFormState } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';
import { ActionResult } from '@/utils/action-result';
import { ROUTES } from '@/constants/routes-paths';

/**
 * Map a thrown error to a stable RbacFormState.
 * Call this from inside the try/catch of every server action.
 *
 * Uses error-code matching (not `instanceof Prisma.PrismaClientKnownRequestError`)
 * so we don't pull the Prisma runtime into client bundles — Prisma's generated
 * client references `node:module` which can't be bundled for the browser.
 */
export function mapErrorToFormState(
  err: unknown,
  fallbackMessage = 'An error occurred. Please try again.'
): RbacFormState {
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (code === 'P2002') {
      return {
        type: ActionResult.VALIDATION,
        message: 'A record with that identifier already exists.',
        errors: {},
      };
    }
    if (code === 'P2025') {
      return {
        type: ActionResult.VALIDATION,
        message: 'Record not found.',
        errors: {},
      };
    }
    if (code === 'P2003') {
      return {
        type: ActionResult.VALIDATION,
        message: 'Cannot complete: this record is referenced by other records.',
        errors: {},
      };
    }
  }

  // Surface the message from any Error (replaces the old RbacPolicyError branch —
  // policy errors are plain Errors now, with the code attached as a property).
  if (err instanceof Error) {
    return {
      type: ActionResult.VALIDATION,
      message: err.message,
      errors: {},
    };
  }

  console.error('RBAC action failed:', err);
  return {
    type: ActionResult.UNEXPECTED,
    message: fallbackMessage,
  };
}

/**
 * Build a success result and revalidate the RBAC page.
 */
export function buildSuccess(message?: string): RbacFormState {
  revalidatePath(ROUTES.ADMIN_RBAC);
  return { type: ActionResult.SUCCESS, message };
}

/**
 * Build a validation-error result from a Zod field-errors map.
 */
export function buildValidationError(
  fieldErrors: Record<string, string[] | undefined>
): RbacFormState {
  const errors: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(fieldErrors)) {
    if (value && value.length) {
      errors[key] = value;
    }
  }
  return {
    type: ActionResult.VALIDATION,
    message: 'Validation failed.',
    errors,
  };
}

import 'server-only';

import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { hasPermission } from '@/utils/permissions';
import { getUserPermissions } from '@/data/permissions-dto';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

/**
 * Discriminated union returned by `requirePermission`. Composed from the shared
 * per-branch types in `@/utils/action-result` so the shape stays consistent with
 * the rest of the result-bearing API.
 * - SUCCESS:     session valid and permission granted; `data` is the user.
 * - UNAUTHORIZED: no session.
 * - FORBIDDEN:   session valid but lacks the permission key.
 * - UNEXPECTED:  unhandled error during session/permission lookup.
 */
export type RequirePermissionResult =
  | SuccessResult<SessionUserDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/**
 * Check the current session user for the given permission key. Returns the
 * discriminated union above; callers narrow on `type` and pass `data` (the
 * user) or `message` through to their own branches.
 */
export async function requirePermission(
  key: string
): Promise<RequirePermissionResult> {
  try {
    const session = await getSessionUserDTO();
    if (!session) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Unauthorized',
      };
    }
    const perms = await getUserPermissions(session.id);
    if (!hasPermission(perms, key)) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: `Forbidden: missing permission "${key}"`,
      };
    }
    return {
      type: ActionResult.SUCCESS,
      data: session,
      message: 'Authorized.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Check if a specific user has a given permission. Returns `true` if the
 * user has the key (or a matching wildcard parent).
 */
export async function can(userId: string, perm: string): Promise<boolean> {
  try {
    const userPerms = await getUserPermissions(userId);
    return hasPermission(userPerms, perm);
  } catch {
    return false;
  }
}

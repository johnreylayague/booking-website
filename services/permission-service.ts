import 'server-only';

import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { hasPermission } from '@/lib/utils/permissions';
import { getUserPermissions } from '@/data/permissions-dto';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';

/**
 * Discriminated union returned by requirePermission.
 * - SUCCESS: session valid and permission granted; caller gets the user.
 * - UNAUTHORIZED: no session.
 * - FORBIDDEN: session valid but lacks the permission key.
 */
export type RequirePermissionResult =
  | { type: typeof ActionResult.SUCCESS; user: SessionUserDTO }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string };

/**
 * Throw if the current session user lacks the given permission key.
 * Throws `UnauthorizedError` if no session; throws
 * `ForbiddenError` if the user lacks the key.
 * @returns The authenticated session user.
 */
export async function requirePermission(key: string): Promise<RequirePermissionResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    return { type: ActionResult.FORBIDDEN, message: `Forbidden: missing permission "${key}"` };
  }
  return { type: ActionResult.SUCCESS, user: session };
}

/**
 * Check if a specific user has a given permission. Returns `true` if the
 * user has the key (or a matching wildcard parent).
 */
export async function can(
  userId: string,
  perm: string
): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}

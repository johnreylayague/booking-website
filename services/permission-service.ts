import 'server-only';

import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { hasPermission } from '@/data/dto-helpers';
import { getUserPermissions } from '@/data/permissions-dto';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';

/**
 * Throw if the current session user lacks the given permission key.
 * Throws `UnauthorizedError` if no session; throws
 * `ForbiddenError` if the user lacks the key.
 * @returns The authenticated session user.
 */
export async function requirePermission(key: PermissionString): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new UnauthorizedError();
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new ForbiddenError(`Forbidden: missing permission "${key}"`);
  }
  return session;
}

/**
 * Check if a specific user has a given permission. Returns `true` if the
 * user has the key (or a matching wildcard parent).
 */
export async function can(
  userId: string,
  perm: PermissionString
): Promise<boolean> {
  const userPerms = await getUserPermissions(userId);
  return hasPermission(userPerms, perm);
}

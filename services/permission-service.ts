import 'server-only';

import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { hasPermission } from '@/data/dto-helpers';
import { getUserPermissions } from '@/data/permissions-dto';
import type { PermissionString } from '@/lib/auth/permissions-seed';

/**
 * Throw if the current session user lacks the given permission key.
 * Throws `Error('Unauthorized')` if no session; throws
 * `Error('Forbidden: missing permission "X"')` if the user lacks the key.
 */
export async function requirePermission(
  key: PermissionString
): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new Error('Unauthorized');
  }
  const perms = await getUserPermissions(session.id);
  if (!hasPermission(perms, key)) {
    throw new Error(`Forbidden: missing permission "${key}"`);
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

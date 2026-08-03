import 'server-only';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { findActivePageByPath } from '@/data/page-dto';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { UnauthorizedError, ForbiddenError, NoMatchingPageError } from '@/lib/errors';

/**
 * Gate-style access check — exact mirror of requirePageAccess.
 * - Fetches the session inside (no parameter).
 * - Throws typed errors on deny:
 *     UnauthorizedError      — no session
 *     ForbiddenError         — session lacks perm (carries missing key in message)
 *     NoMatchingPageError    — config error (pages row missing)
 * - Returns the session user on success.
 */
export async function requireSectionAccess(
  path: string,
): Promise<SessionUserDTO> {
  const session = await getSessionUserDTO();
  if (!session) {
    throw new UnauthorizedError();
  }

  const page = await findActivePageByPath(path);
  if (!page) {
    throw new NoMatchingPageError(path);
  }

  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey as PermissionString;
    const perms = await getUserPermissions(session.id);
    if (!hasPermission(perms, key)) {
      throw new ForbiddenError(
        `Forbidden: missing permission "${key}"`,
      );
    }
  }
  return session;
}

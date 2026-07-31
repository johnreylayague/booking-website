import 'server-only';
import { redirect } from 'next/navigation';
import { getCurrentSession } from './session';
import { getUserPermissions, hasPermission } from './permissions';
import { matchPage } from './page-access';
import { getAllActivePages } from '@/lib/queries/pages';
import { userInGroup, getUserGroupIds } from '@/lib/queries/groups';
import type { PageRouteTypeDTO } from '@/lib/dto/page';
import type { PermissionString } from './permissions-seed';

interface PageAccessResult {
  session: NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>;
  page: {
    pathPattern: string;
    requiredPermissionId: string | null;
    requiredPermissionKey: string | null;
    requiredGroupId: string | null;
    routeType: PageRouteTypeDTO;
  };
  /** True when the path matched a glob pattern (e.g. /admin/courts/*). */
  isPatternMatch: boolean;
}

/**
 * Single gate for the entire app.
 *
 * Lookup order:
 *  1. matchPage(pathname) — exact, then glob.
 *  2. If no row and the path is under `/admin/`, `/staff/`, or `/customer/`,
 *     fail closed (redirect to /forbidden).
 *  3. If routeType is `API`, skip the group/permission checks (the API
 *     handler is responsible for its own auth).
 *  4. Otherwise, run the auth → group → permission gates.
 *
 * Returns `{ session, page, isPatternMatch }` on success.
 */
export async function requirePageAccess(pathname: string): Promise<PageAccessResult> {
  const match = await matchPage(pathname);

  // No row for a known protected prefix → fail closed.
  if (!match) {
    if (
      pathname.startsWith('/admin') ||
      pathname.startsWith('/staff') ||
      pathname.startsWith('/customer')
    ) {
      redirect('/forbidden');
    }
    // Outside protected areas: pass through (public route).
    return {
      session: (await getCurrentSession())!,
      page: {
        pathPattern: pathname,
        requiredPermissionId: null,
        requiredPermissionKey: null,
        requiredGroupId: null,
        routeType: 'UI',
      },
      isPatternMatch: false,
    };
  }

  const session = await getCurrentSession();

  // API route: handler is responsible for its own auth.
  if (match.page.routeType === 'API') {
    if (!session?.user) {
      // Match the existing requireAuth behavior: API-style 403 isn't right
      // here because the matcher itself is the gate; throw a 401-shaped
      // fallback by redirecting. Most API routes will run their own
      // auth before this returns, but this keeps the contract safe.
      redirect('/forbidden');
    }
    return {
      session,
      page: {
        pathPattern: match.page.pathPattern,
        requiredPermissionId: match.page.requiredPermissionId,
        requiredPermissionKey: match.page.requiredPermissionKey,
        requiredGroupId: match.page.requiredGroupId,
        routeType: 'API',
      },
      isPatternMatch: match.isPatternMatch,
    };
  }

  // UI route: must have a session.
  if (!session?.user) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(pathname)}`);
  }

  // Group gate. Exact membership — admins do NOT auto-open customer pages
  // under the new design. If you need that, add the user to the group.
  if (match.page.requiredGroupId) {
    const isMember = await userInGroup(session.user.id, match.page.requiredGroupId);
    if (!isMember) {
      redirect('/forbidden');
    }
  }

  // Permission gate. The matched page exposes the hydrated permission key
  // (e.g. "pages.rbac"); `hasPermission` accepts a PermissionString and
  // supports wildcards, so passing the key directly is the contract.
  if (match.page.requiredPermissionKey) {
    const perms = await getUserPermissions(session.user.id);
    if (!hasPermission(perms, match.page.requiredPermissionKey as PermissionString)) {
      redirect('/forbidden');
    }
  }

  return {
    session,
    page: {
      pathPattern: match.page.pathPattern,
      requiredPermissionId: match.page.requiredPermissionId,
      requiredPermissionKey: match.page.requiredPermissionKey,
      requiredGroupId: match.page.requiredGroupId,
      routeType: match.page.routeType,
    },
    isPatternMatch: match.isPatternMatch,
  };
}

/**
 * Sidebar helper: returns the active pages visible to the given user.
 * Used by the admin sidebar to render the nav.
 *
 * Shares the same predicates as the gate (group + permission) so the
 * sidebar cannot drift from what the gate actually allows.
 */
export async function getVisiblePagesForUser(userId: string | undefined) {
  const pages = await getAllActivePages();

  if (!userId) {
    return pages.filter(
      (p) => !p.requiredPermissionKey && !p.requiredGroupId
    );
  }

  const perms = await getUserPermissions(userId);
  const groupIds = await getUserGroupIds(userId);

  return pages.filter((p) => {
    if (p.requiredPermissionKey && !hasPermission(perms, p.requiredPermissionKey as PermissionString)) {
      return false;
    }
    if (p.requiredGroupId && !groupIds.has(p.requiredGroupId)) {
      return false;
    }
    return true;
  });
}

import 'server-only';
import { redirect } from 'next/navigation';
import { getCurrentSession } from './session';
import { getUserPermissions, hasPermission } from './permissions';
import { computeUserKind, isAtLeast, type UserKind } from './user-kind';
import { matchPage } from './page-access';
import { getAllActivePages } from '@/lib/queries/pages';
import type { PageRouteTypeDTO } from '@/lib/dto/page';
import type { PermissionString } from './permissions-seed';

interface PageAccessResult {
  session: NonNullable<Awaited<ReturnType<typeof getCurrentSession>>>;
  page: {
    pathPattern: string;
    requiredPermission: string | null;
    requiredUserKind: string | null;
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
 *  3. If routeType is `API`, skip the kind/permission checks (the API
 *     handler is responsible for its own auth).
 *  4. Otherwise, run the auth → kind → permission gates.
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
        requiredPermission: null,
        requiredUserKind: null,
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
        requiredPermission: match.page.requiredPermission,
        requiredUserKind: match.page.requiredUserKind,
        routeType: 'API',
      },
      isPatternMatch: match.isPatternMatch,
    };
  }

  // UI route: must have a session.
  if (!session?.user) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(pathname)}`);
  }

  // Kind gate.
  if (match.page.requiredUserKind) {
    const userKind = await computeUserKind(session.user.id);
    const requiredKind = match.page.requiredUserKind as UserKind;
    if (!isAtLeast(userKind, requiredKind)) {
      redirect('/forbidden');
    }
  }

  // Permission gate.
  if (match.page.requiredPermission) {
    const perms = await getUserPermissions(session.user.id);
    if (!hasPermission(perms, match.page.requiredPermission as PermissionString)) {
      redirect('/forbidden');
    }
  }

  return {
    session,
    page: {
      pathPattern: match.page.pathPattern,
      requiredPermission: match.page.requiredPermission,
      requiredUserKind: match.page.requiredUserKind,
      routeType: match.page.routeType,
    },
    isPatternMatch: match.isPatternMatch,
  };
}

/**
 * Sidebar helper: returns the active pages visible to the given user.
 * Used by the admin sidebar to render the nav.
 */
export async function getVisiblePagesForUser(userId: string | undefined) {
  const pages = await getAllActivePages();

  if (!userId) {
    return pages.filter(
      (p) => !p.requiredPermission && !p.requiredUserKind
    );
  }

  const perms = await getUserPermissions(userId);
  const kind = await computeUserKind(userId);

  return pages.filter((p) => {
    if (p.requiredPermission && !hasPermission(perms, p.requiredPermission as PermissionString)) {
      return false;
    }
    if (p.requiredUserKind && !isAtLeast(kind, p.requiredUserKind as UserKind)) {
      return false;
    }
    return true;
  });
}

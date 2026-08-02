import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSessionUserDTO } from '@/data/auth';
import { can, getUserPermissions, hasPermission } from '@/data/permissions-dto';
import { matchGlob, scoreSpecificity, toDTO, toNavDTO } from './dto-helpers';
import type {
  PageDTO,
  PageNavDTO,
  PageRbacCapabilities,
  PageMatchDTO,
  PageRouteTypeDTO,
} from '@/lib/dto/page';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { FORBIDDEN_PATH, loginRouteFor } from '@/constants/routes';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { requirePermission } from '@/data/permissions-dto';

/**
 * Permission keys for page DTOs. Used only by admin-gated queries.
 * (Public sidebar uses `getAllActivePages` ungated.)
 */
const PAGE_KEYS = {
  adminAll: 'pages.*' as PermissionString,
  rbacAll: 'rbac.*' as PermissionString,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Reads (cached per request)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * All active pages, ordered for sidebar/menu rendering.
 */
export const getAllActivePages = cache(async (): Promise<PageNavDTO[]> => {
  const rows = await prisma.page.findMany({
    where: { isActive: true },
    select: {
      id: true,
      pathPattern: true,
      displayName: true,
      routeType: true,
      sortOrder: true,
      icon: true,
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
    },
    orderBy: [{ sortOrder: 'asc' }, { displayName: 'asc' }],
  });
  return rows.map(toNavDTO);
});

/**
 * Full DTO list for the admin Pages tab.
 */
export const getAllPages = cache(async (): Promise<PageDTO[]> => {
  await requirePermission(PAGE_KEYS.adminAll);
  const rows = await prisma.page.findMany({
    select: {
      id: true,
      pathPattern: true,
      displayName: true,
      description: true,
      routeType: true,
      parentId: true,
      sortOrder: true,
      isActive: true,
      icon: true,
      createdAt: true,
      updatedAt: true,
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
    },
    orderBy: [{ sortOrder: 'asc' }, { displayName: 'asc' }],
  });
  return rows.map(toDTO);
});

/**
 * Look up a single page by exact path pattern.
 */
export const getPageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({
      where: { pathPattern },
      select: {
        id: true,
        pathPattern: true,
        displayName: true,
        description: true,
        routeType: true,
        parentId: true,
        sortOrder: true,
        isActive: true,
        icon: true,
        createdAt: true,
        updatedAt: true,
        requiredPermissionId: true,
        requiredPerm: { select: { key: true } },
      },
    });
    return row ? toDTO(row) : null;
  }
);

/*
 * Look up a page by primary key (`id`).
 * For path-based lookup, use `getPageByPath`.
 */
export async function getPageById(id: number): Promise<PageDTO | null> {
  const row = await prisma.page.findUnique({
    where: { id },
    select: {
      id: true,
      pathPattern: true,
      displayName: true,
      description: true,
      routeType: true,
      parentId: true,
      sortOrder: true,
      isActive: true,
      icon: true,
      createdAt: true,
      updatedAt: true,
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
    },
  });
  return row ? toDTO(row) : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Path matching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Match a request path against the page table.
 *
 *  1. Try exact match (`/admin/rbac`).
 *  2. Fall back to glob patterns (containing `*`), ordered by specificity:
 *     - more literal segments wins
 *     - fewer `*` wins
 *
 * Returns `{ page, isPatternMatch: true }` on a hit, `null` otherwise.
 */
export async function matchPage(
  pathname: string
): Promise<PageMatchDTO | null> {
  const pages = await getAllActivePages();

  // 1. Exact match
  const exact = pages.find((p) => p.pathPattern === pathname);
  if (exact) return { page: exact, isPatternMatch: false };

  // 2. Pattern scan, ordered by specificity
  const patterns = pages
    .filter((p) => p.pathPattern.includes('*'))
    .sort(
      (a, b) =>
        scoreSpecificity(b.pathPattern) - scoreSpecificity(a.pathPattern)
    );

  for (const p of patterns) {
    if (matchGlob(p.pathPattern, pathname)) {
      return { page: p, isPatternMatch: true };
    }
  }

  return null;
}

/**
 * Higher score = more specific = tried first.
 *   /admin/courts/*  →  2 literal + 1 wildcard  =  20 - 1 = 19
 *   /admin/courts    →  2 literal + 0 wildcard  =  20 - 0 = 20
 *   /admin/*         →  1 literal + 1 wildcard  =  10 - 1 =  9
 *   /admin/**        →  1 literal + 2 wildcards =  10 - 2 =  8
 */
// (scoreSpecificity and matchGlob moved to data/dto-helpers.ts)

/**
 * Build a `PageNavDTO` map keyed by pathPattern. Useful for the sidebar
 * to look up displayName/requiredPermission without a second DB query.
 */
export async function getPageNavByPath(): Promise<Map<string, PageNavDTO>> {
  const pages = await getAllActivePages();
  const map = new Map<string, PageNavDTO>();
  for (const p of pages) map.set(p.pathPattern, p);
  return map;
}

// ─────────────────────────────────────────────────────────────────────────────
// Access gate
// ─────────────────────────────────────────────────────────────────────────────

interface PageAccessResult {
  session: NonNullable<Awaited<ReturnType<typeof getSessionUserDTO>>>;
  page: {
    pathPattern: string;
    requiredPermissionId: number | null;
    requiredPermissionKey: string | null;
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
 *  2. If no row, fail closed (redirect to /forbidden).
 *  3. If routeType is `API`, skip the permission check (the API handler is
 *     responsible for its own auth).
 *  4. Otherwise, run the auth → permission gates.
 *
 * Returns `{ session, page, isPatternMatch }` on success.
 *
 * Invariant: callers must pass a pathname under a protected prefix
 * (`/admin/*`, `/staff/*`, `/customer/*`). The gate is only invoked from
 * `app/(protected)/layout.tsx`, which shares its matcher scope with
 * `proxy.ts`. Public paths are not gated.
 */
export async function requirePageAccess(
  pathname: string
): Promise<PageAccessResult> {
  const match = await matchPage(pathname);

  // No row for a known protected prefix → fail closed.
  if (!match) {
    redirect(FORBIDDEN_PATH);
  }

  const user = await getSessionUserDTO();

  // API route: handler is responsible for its own auth.
  if (match.page.routeType === 'API') {
    if (!user) {
      // Match the existing requireAuth behavior: API-style 403 isn't right
      // here because the matcher itself is the gate; throw a 401-shaped
      // fallback by redirecting. Most API routes will run their own
      // auth before this returns, but this keeps the contract safe.
      redirect(FORBIDDEN_PATH);
    }
    return {
      session: user,
      page: {
        pathPattern: match.page.pathPattern,
        requiredPermissionId: match.page.requiredPermissionId,
        requiredPermissionKey: match.page.requiredPermissionKey,
        routeType: 'API',
      },
      isPatternMatch: match.isPatternMatch,
    };
  }

  // UI route: must have a session.
  if (!user) {
    const loginRoute = loginRouteFor(pathname);
    redirect(`${loginRoute}?callbackUrl=${encodeURIComponent(pathname)}`);
  }

  // Permission gate. The matched page exposes the hydrated permission key
  // (e.g. "pages.rbac"); `hasPermission` accepts a PermissionString and
  // supports wildcards, so passing the key directly is the contract.
  if (match.page.requiredPermissionKey) {
    const perms = await getUserPermissions(user.id);
    if (
      !hasPermission(
        perms,
        match.page.requiredPermissionKey as PermissionString
      )
    ) {
      redirect(FORBIDDEN_PATH);
    }
  }

  return {
    session: user,
    page: {
      pathPattern: match.page.pathPattern,
      requiredPermissionId: match.page.requiredPermissionId,
      requiredPermissionKey: match.page.requiredPermissionKey,
      routeType: match.page.routeType,
    },
    isPatternMatch: match.isPatternMatch,
  };
}

/**
 * Sidebar helper: returns the active pages visible to the given user.
 * Used by the admin sidebar to render the nav.
 *
 * Shares the same predicate as the gate (permission) so the sidebar
 * cannot drift from what the gate actually allows.
 */
export async function getVisiblePagesForUser(userId: string | undefined) {
  const pages = await getAllActivePages();

  // Strict sidebar semantics: a page appears in the sidebar iff the user
  // has its required permission. Pages with no `requiredPermissionKey`
  // (null) are NOT shown to anyone — they remain reachable by direct URL
  // through `requirePageAccess`, but the sidebar stops advertising them.
  if (!userId) return [];

  const perms = await getUserPermissions(userId);

  return pages.filter((p) => {
    if (!p.requiredPermissionKey) return false;
    return hasPermission(perms, p.requiredPermissionKey as PermissionString);
  });
}

/**
 * Capabilities for managing the Pages tab (admin/RBAC).
 * Returns the user's ability to create / update / delete Page rows.
 */
export async function getPageRbacCapabilities(
  userId: string
): Promise<PageRbacCapabilities> {
  await requirePermission(PAGE_KEYS.rbacAll);
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(userId, PERMISSIONS.RBAC_CREATE),
    can(userId, PERMISSIONS.RBAC_UPDATE),
    can(userId, PERMISSIONS.RBAC_DELETE),
  ]);
  return { canCreate, canUpdate, canDelete };
}

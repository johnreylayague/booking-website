import 'server-only';

import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { getUserPermissions } from '@/data/permissions-dto';
import { hasPermission } from '@/data/dto-helpers';
import { can, requirePermission } from '@/services/permission-service';
import { withErrorHandling } from '@/lib/queries/errors';
import {
  findActivePageByPath,
  findAllActivePages,
  findAllPages,
  findPagesPaginated,
} from '@/data/page-dto';
import type {
  PageDTO,
  PageNavByPath,
  PageNavDTO,
  PageRbacCapabilities,
} from '@/lib/dto/page';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import type { PaginatedResult } from '@/lib/types';
import {
  ForbiddenError,
  NoMatchingPageError,
  UnauthorizedError,
} from '@/lib/errors';

/**
 * Page service — auth + business rules.
 *
 * The access gate (`requirePageAccess`), sidebar helper
 * (`getVisiblePagesForUser`), and RBAC capabilities
 * (`getPageRbacCapabilities`) live here. The DTO (`data/page-dto.ts`) is
 * pure data access — no auth, no throws.
 *
 * Permission keys. Keep these in sync with `auth_permission.key`.
 */
const PAGE_KEYS = {
  adminAll: 'pages.*' as PermissionString,
  rbacAll: 'rbac.*' as PermissionString,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Access gate
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Pure data-access gate. Returns the matched page AND the session user on
 * success, so callers don't re-derive the session the gate already resolved.
 * Throws plain `Error` on deny — the caller (the protected layout) is
 * responsible for the actual HTTP redirect.
 *
 * Throw contract (matched by `app/(protected)/layout.tsx`):
 *   - `'Unauthorized'` → caller redirects to per-prefix login.
 *   - `'No matching page'` → caller redirects to /forbidden.
 *   - `'Forbidden: missing permission "X"'` → caller redirects to /forbidden.
 *
 * Check order (matches the project's "session before permission" pattern):
 *   1. Session check.
 *   2. Page check — exact `pathPattern` match against ACTIVE pages only.
 *      `pathPattern` is unique, so this is a single-row lookup; a missing
 *      row and a deactivated row are both treated as "no such page".
 *   3. Permission check via exact key match (`hasExactPermission`).
 *
 * Invariant: callers must pass a pathname under a protected prefix
 * (`/admin/*`, `/staff/*`, `/customer/*`). The gate is only invoked from
 * `app/(protected)/layout.tsx`, which shares its matcher scope with
 * `proxy.ts`. Public paths are not gated.
 */
export async function requirePageAccess(
  pathname: string
): Promise<{ page: PageNavDTO; user: SessionUserDTO }> {
  // 1. Session check (the project's "session before permission" pattern).
  const user = await getSessionUserDTO();
  if (!user) {
    throw new UnauthorizedError();
  }

  // 2. Page check. Single-row lookup — `pathPattern` is @unique, so loading
  //    every active page to find one was unnecessary. The DTO also filters
  //    `isActive`, so a deactivated page resolves to null and fails closed
  //    through NoMatchingPageError, same as an unknown path.
  const page = await findActivePageByPath(pathname);
  if (!page) {
    throw new NoMatchingPageError(pathname);
  }

  // 3. Permission check. Exact key match — `page.requiredPermissionKey` is a
  //    single concrete key, so no wildcard expansion is needed. Calls
  //    `hasExactPermission` directly rather than `can()`, because `can()`
  //    delegates to the wildcard-aware `hasPermission`
  //    (permission-service.ts:33). `getUserPermissions` is cache()-wrapped
  //    and already loaded for the sidebar, so this costs no extra query.
  if (page.requiredPermissionKey) {
    const key = page.requiredPermissionKey as PermissionString;
    const perms = await getUserPermissions(user.id);
    // hasExactPermission uses plain includes() — "pages.*" does not literally
    // include "pages.courts", so wildcard grants are missed. Switch to
    // hasPermission which walks prefix wildcards (e.g. "pages.*" satisfies "pages.courts").
    if (!hasPermission(perms, key)) {
      throw new ForbiddenError(`Forbidden: missing permission "${key}"`);
    }
  }

  return { page, user };
}

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar + RBAC helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sidebar helper: returns the active pages visible to the given user.
 * Used by the admin sidebar to render the nav.
 *
 * Shares the same predicate as the gate (permission) so the sidebar
 * cannot drift from what the gate actually allows.
 */
export async function getVisiblePagesForUser(userId: string | undefined) {
  const pages = await findAllActivePages();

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
 * Admin: full list of pages (for the Pages tab). Gated by `pages.*`.
 */
export async function getAllPagesForAdmin(): Promise<PageDTO[]> {
  await requirePermission(PAGE_KEYS.adminAll);
  return findAllPages();
}

/**
 * Admin: paginated list of pages (for the Pages tab with pagination).
 */
export async function getPagesForAdminPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<PaginatedResult<PageDTO>> {
  return withErrorHandling(async () => {
    await requirePermission(PAGE_KEYS.adminAll);
    const { items, total } = await findPagesPaginated(params);
    return {
      items,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    };
  }, 'getPagesForAdminPage');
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

/**
 * O(1) `pathPattern` → nav-entry lookup. Used by the sidebar / nav
 * to resolve a current path's display info without a second DB query.
 *
 * The source `findAllActivePages()` is itself `cache()`-wrapped, so
 * repeated calls within the same request cost 1 DB query.
 */
export async function getPageNavByPath(): Promise<PageNavByPath> {
  const pages = await findAllActivePages();
  return Object.fromEntries(pages.map((p) => [p.pathPattern, p]));
}

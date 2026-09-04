import 'server-only';

import { prisma } from '@/lib/prisma';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
export { getSessionUserDTO };
import { getUserPermissions, getUserGroupIds } from '@/data/permissions-dto';
import { hasPermission } from '@/utils/permissions';
import {
  can,
  requirePermission,
  type RequirePermissionResult,
} from '@/services/permission-service';
import {
  findActivePageByPath,
  findActivePagesByPermissionKeyPrefix,
  findActivePagesByPrefix,
  findAllActivePages,
  findAllPages,
  findPagesPaginated,
} from '@/data/page-dto';
import type {
  PageDTO,
  PageNavByPath,
  PageNavDTO,
  PageRbacCapabilities,
  PageRouteTypeDTO,
} from '@/types/page';
import { PERMISSIONS } from '@/constants/permissions';
import type { PaginatedResult } from '@/types/pagination';
import { ActionResult } from '@/utils/action-result';
import type {
  SuccessResult,
  UnauthorizedResult,
  ForbiddenResult,
  NoMatchingPageResult,
  UnexpectedResult,
} from '@/utils/action-result';

/**
 * Page service — auth + business rules.
 *
 * The access gate (`requirePageAccess`), sidebar helper
 * (`getVisiblePagesForUser`), and RBAC capabilities
 * (`getPageRbacCapabilities`) live here. The DTO (`data/page-dto.ts`) is
 * pure data access — no auth, no throws.
 */

export type PageAccessData = {
  page: PageDTO;
  user: SessionUserDTO;
  perms: string[];
};

// ─────────────────────────────────────────────────────────────────────────────
// Access gate
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Pure data-access gate. Returns a narrow union composed of shared
 * per-branch result types — matching the shape of `getCustomerBookingsPageData`
 * and other service functions.
 *
 * Branch contract (matched by `app/(protected)/layout.tsx`):
 *   - `SUCCESS`          → data: { page, user, perms }
 *   - `UNAUTHORIZED`     → caller redirects to per-prefix login
 *   - `NO_MATCHING_PAGE` → caller redirects to role dashboard; may carry `perms`
 *   - `FORBIDDEN`        → caller redirects to /forbidden
 *
 * Check order (matches the project's "session before permission" pattern):
 *   1. Session check.
 *   2. Page check — exact `pathPattern` match against ACTIVE pages only.
 *      `pathPattern` is unique, so this is a single-row lookup; a missing
 *      row and a deactivated row are both treated as "no such page".
 *   3. Permission check via exact key match (`hasPermission`).
 *
 * Invariant: callers must pass a pathname under a protected prefix
 * (`/admin/*`, `/staff/*`, `/customer/*`). The gate is only invoked from
 * `app/(protected)/layout.tsx`, which shares its matcher scope with
 * `proxy.ts`. Public paths are not gated.
 */
export type RequirePageAccessResult =
  | SuccessResult<PageAccessData>
  | UnauthorizedResult
  | NoMatchingPageResult<{ perms: string[] }>
  | ForbiddenResult
  | UnexpectedResult;

export async function requirePageAccess(
  pathname: string
): Promise<RequirePageAccessResult> {
  // ─── SIMULATION ──────────────────────────────────────────────────────────
  // Uncomment ONE block below to force that result type, then comment it back
  // out when done. Real logic lives in the `try` block further down.
  //
  // return {
  //   type: ActionResult.SUCCESS,
  //   data: { page: null as any, user: null as any, perms: [] },
  //   message: 'simulated',
  // };
  // return {
  //   type: ActionResult.UNAUTHORIZED,
  //   data: null,
  //   message: 'Simulated: please log in.',
  // };
  // return {
  //   type: ActionResult.NO_MATCHING_PAGE,
  //   data: { perms: [] },
  //   message: 'Simulated: no active page matches this path.',
  // };
  // return {
  //   type: ActionResult.FORBIDDEN,
  //   data: null,
  //   message: 'Simulated: missing permission.',
  // };
  // return {
  //   type: ActionResult.UNEXPECTED,
  //   data: null,
  //   message: 'Simulated: unexpected error.',
  // };
  // ──────────────────────────────────────────────────────────────────────────

  try {
    // 1. Session check.
    const user = await getSessionUserDTO();

    if (!user) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in.',
      };
    }

    // 2. Permission check — `getUserPermissions` is `cache()`-wrapped.
    const perms = await getUserPermissions(user.id);

    // 3. Page check. Single-row lookup; `pathPattern` is @unique.
    const page = await findActivePageByPath(pathname);

    if (!page) {
      return {
        type: ActionResult.NO_MATCHING_PAGE,
        data: { perms },
        message: `No active page matches "${pathname}".`,
      };
    }

    // 4. Group-page check — user must belong to a group that has this page assigned.
    const userGroupIds = await getUserGroupIds(user.id);
    if (userGroupIds.length > 0) {
      const groupPage = await prisma.groupPage.findFirst({
        where: { pageId: page.id, groupId: { in: userGroupIds } },
      });
      if (!groupPage) {
        return {
          type: ActionResult.FORBIDDEN,
          data: null,
          message: 'Your role does not have access to this page.',
        };
      }
    }

    // 5. Capability check. Exact key match on `page.requiredPermissionKey`.
    if (page.requiredPermissionKey) {
      const key = page.requiredPermissionKey;
      if (!hasPermission(perms, key)) {
        return {
          type: ActionResult.FORBIDDEN,
          data: null,
          message: `Missing permission "${key}".`,
        };
      }
    }

    return {
      type: ActionResult.SUCCESS,
      data: { page, user, perms },
      message: 'Access granted.',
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

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar + RBAC helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sidebar helper: returns active pages visible to the given user based on
 * their group membership (auth_group_page table).
 *
 * Each page a user can see in the sidebar must have an entry in auth_group_page
 * linking to one of the user's groups. No permission key namespace filtering.
 */
export async function getSidebarPagesForUser(
  userId: string | undefined,
  _prefix?: string
): Promise<PageNavDTO[]> {
  if (!userId) return [];

  const groupIds = await getUserGroupIds(userId);
  if (!groupIds.length) return [];

  const groupPages = await prisma.groupPage.findMany({
    where: { groupId: { in: groupIds }, page: { isActive: true } },
    include: {
      page: {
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
      },
    },
  });

  return groupPages
    .map((gp) => gp.page)
    .filter((p) => p != null)
    .sort(
      (a, b) =>
        a.sortOrder - b.sortOrder || a.displayName.localeCompare(b.displayName)
    )
    .map((p) => ({
      id: p.id,
      pathPattern: p.pathPattern,
      displayName: p.displayName,
      requiredPermissionId: p.requiredPermissionId,
      requiredPermissionKey: p.requiredPerm?.key ?? null,
      routeType: p.routeType as PageRouteTypeDTO,
      sortOrder: p.sortOrder,
      icon: p.icon,
    }));
}

/**
 * Back-compat wrapper. Same as `getSidebarPagesForUser(id)` without prefix.
 * Kept so existing callers (actions, admin Pages tab, anything we missed)
 * don't break.
 */
export async function getVisiblePagesForUser(userId: string | undefined) {
  return getSidebarPagesForUser(userId);
}

/**
 * Sidebar helper (permission-namespace scoped): returns active pages
 * whose `requiredPermissionKey` starts with the given prefix, further
 * filtered by what the user can access.
 *
 * Use this instead of `getSidebarPagesForUser(userId, pathPrefix)` when
 * the role layout wants the sidebar scope signal to be permission-based
 * rather than URL-based.
 *
 * Mirrors the original `getSidebarPagesForUser` filter chain — pages
 * with no `requiredPermissionKey` are hidden from all sidebars.
 */
type SidebarResult =
  | SuccessResult<{ user: SessionUserDTO; pages: PageNavDTO[] }>
  | UnauthorizedResult
  | UnexpectedResult;

export async function getSidebarPagesForUserByPermission(
  permissionKeyPrefix: string
): Promise<SidebarResult> {
  // ─── SIMULATION ──────────────────────────────────────────────────────────
  // Uncomment ONE block below to force that result type, then comment it back
  // out when done. Real logic lives in the `try` block further down.
  //
  // return {
  //   type: ActionResult.SUCCESS,
  //   data: { user: null as any, pages: [] },
  //   message: 'simulated',
  // };
  // return {
  //   type: ActionResult.UNAUTHORIZED,
  //   data: null,
  //   message: 'Simulated: session expired before sidebar loaded.',
  // };
  // return {
  //   type: ActionResult.UNEXPECTED,
  //   data: null,
  //   message: 'Simulated: sidebar fetch failed.',
  // };
  // ──────────────────────────────────────────────────────────────────────────

  try {
    const user = await getSessionUserDTO();
    if (!user) {
      // Defensive — parent layout should have gated this. Reachable only on
      // contract drift (session expires between layout and sidebar fetch).
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Session expired before sidebar could load.',
      };
    }

    const [perms, pages] = await Promise.all([
      getUserPermissions(user.id),
      findActivePagesByPermissionKeyPrefix(permissionKeyPrefix),
    ]);

    const visible = pages.filter((p) => {
      if (!p.requiredPermissionKey) return false;
      return hasPermission(perms, p.requiredPermissionKey);
    });

    return {
      type: ActionResult.SUCCESS,
      data: { user, pages: visible },
      message: 'Sidebar loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error ? error.message : 'Failed to load sidebar.',
    };
  }
}

/**
 * Admin: full list of pages (for the Pages tab). Gated by `pages.*`.
 */
export async function getAllPagesForAdmin(): Promise<
  PageDTO[] | RequirePermissionResult
> {
  try {
    const result = await requirePermission(PERMISSIONS.PAGES_ALL);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }
    return findAllPages();
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? `getAllPagesForAdmin: ${error.message}`
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Admin: paginated list of pages (for the Pages tab with pagination).
 */
export async function getPagesForAdminPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<PaginatedResult<PageDTO> | RequirePermissionResult> {
  try {
    const result = await requirePermission(PERMISSIONS.PAGES_ALL);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }
    const { items, total } = await findPagesPaginated(params);
    return {
      items,
      total,
      page: params.page,
      pageSize: params.pageSize,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? `getPagesForAdminPage: ${error.message}`
          : 'An unexpected error occurred.',
    };
  }
}

/**
 * Capabilities for managing the Pages tab (admin/RBAC).
 * Returns the user's ability to create / update / delete Page rows.
 */
export type GetPageRbacCapabilitiesResult =
  SuccessResult<PageRbacCapabilities> | RequirePermissionResult;

export async function getPageRbacCapabilities(
  userId: string
): Promise<GetPageRbacCapabilitiesResult> {
  try {
    const result = await requirePermission(PERMISSIONS.RBAC_ALL);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }
    const [canCreate, canUpdate, canDelete] = await Promise.all([
      can(userId, PERMISSIONS.RBAC_CREATE),
      can(userId, PERMISSIONS.RBAC_UPDATE),
      can(userId, PERMISSIONS.RBAC_DELETE),
    ]);
    return {
      type: ActionResult.SUCCESS,
      data: { canCreate, canUpdate, canDelete },
      message: 'Capabilities loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? `getPageRbacCapabilities: ${error.message}`
          : 'An unexpected error occurred.',
    };
  }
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

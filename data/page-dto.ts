import 'server-only';
import type { PageRouteType } from '@/prisma/generated/prisma/enums';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import type { PageDTO, PageNavDTO, PageRouteTypeDTO } from '@/types/page';

/**
 * Page DTO — pure data access.
 *
 * Every function is a thin wrapper around `prisma.page.*`. No session check,
 * no permission check, no auth throws. Auth + business rules live in
 * `lib/services/page-service.ts`.
 *
 * The access gate (`requirePageAccess`), sidebar helper
 * (`getVisiblePagesForUser`), and RBAC capabilities
 * (`getPageRbacCapabilities`) are service functions, not DTOs — they
 * orchestrate data + auth.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Reads (cached per request)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * All active pages, ordered for sidebar/menu rendering.
 */
export const findAllActivePages = cache(async (): Promise<PageNavDTO[]> => {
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
  return rows.map((row) => ({
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    sortOrder: row.sortOrder,
    icon: row.icon,
  }));
});

/**
 * Active pages whose `pathPattern` equals the prefix or starts with
 * `prefix + '/'`. Order matches `findAllActivePages`.
 *
 * Use from role layouts to scope sidebars server-side. Keep
 * `findAllActivePages` for callers that want everything (the parent gate,
 * admin Pages tab, etc.).
 *
 * The `OR` keeps exact-prefix (`/cashier`) and nested (`/cashier/...`)
 * matches while excluding accidentally-similar paths (`/cashier-room`).
 */
export const findActivePagesByPrefix = cache(
  async (prefix: string): Promise<PageNavDTO[]> => {
    const rows = await prisma.page.findMany({
      where: {
        isActive: true,
        OR: [
          { pathPattern: prefix },
          { pathPattern: { startsWith: `${prefix}/` } },
        ],
      },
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
    return rows.map((row) => ({
      id: row.id,
      pathPattern: row.pathPattern,
      displayName: row.displayName,
      requiredPermissionId: row.requiredPermissionId,
      requiredPermissionKey: row.requiredPerm?.key ?? null,
      routeType: row.routeType as PageRouteTypeDTO,
      sortOrder: row.sortOrder,
      icon: row.icon,
    }));
  }
);

/**
 * Active pages whose `requiredPerm.key` starts with the given prefix.
 * Mirrors `findActivePagesByPrefix` (path-based) but scopes by permission
 * namespace instead of URL — used by role layouts that want the sidebar
 * scope signal tied to permission semantics.
 *
 * Caller is responsible for passing a prefix that ends in `.` (or other
 * delimiter) if they want exact-namespace matching, e.g. `'pages.cashier.'`.
 * Without the trailing dot, `pages.cashier` would also match `pages.cashier-room`.
 */
export const findActivePagesByPermissionKeyPrefix = cache(
  async (prefix: string): Promise<PageNavDTO[]> => {
    const rows = await prisma.page.findMany({
      where: {
        isActive: true,
        requiredPermissionId: { not: null },
        requiredPerm: { key: { startsWith: prefix } },
      },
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
    return rows.map((row) => ({
      id: row.id,
      pathPattern: row.pathPattern,
      displayName: row.displayName,
      requiredPermissionId: row.requiredPermissionId,
      requiredPermissionKey: row.requiredPerm?.key ?? null,
      routeType: row.routeType as PageRouteTypeDTO,
      sortOrder: row.sortOrder,
      icon: row.icon,
    }));
  }
);

/**
 * Full DTO list for the admin Pages tab.
 */
export const findAllPages = cache(async (): Promise<PageDTO[]> => {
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
  return rows.map((row) => ({
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    description: row.description,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    icon: row.icon,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
});

/**
 * Paginated DTO list for the admin Pages tab.
 */
export async function findPagesPaginated(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: PageDTO[]; total: number }> {
  const { page, pageSize, search } = params;
  const trimmed = search?.trim() ?? '';
  const where = trimmed
    ? {
        OR: [
          { pathPattern: { contains: trimmed } },
          { displayName: { contains: trimmed } },
        ],
      }
    : {};
  const skip = (page - 1) * pageSize;
  const [rows, total] = await Promise.all([
    prisma.page.findMany({
      where,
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
      skip,
      take: pageSize,
    }),
    prisma.page.count({ where }),
  ]);
  const items: PageDTO[] = rows.map((row) => ({
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    description: row.description,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    icon: row.icon,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
  return { items, total };
}

/**
 * Look up a single ACTIVE page by exact path pattern.
 *
 * Returns null when no row matches OR the matched row is deactivated —
 * callers treat both as "no such page" and fail closed. Deactivating a
 * page in the admin Pages tab therefore makes it unreachable by direct URL.
 */
export const findActivePageByPath = cache(
  async (pathPattern: string): Promise<PageDTO | null> => {
    const row = await prisma.page.findUnique({
      // FILTER: `pathPattern` is @unique; `isActive` narrows it so a
      // deactivated page resolves to null. Note the `isActive: true` inside
      // the `select` block below is column selection — same literal, and it
      // is doing an entirely different job.
      where: { pathPattern, isActive: true },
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
    return row
      ? {
          id: row.id,
          pathPattern: row.pathPattern,
          displayName: row.displayName,
          description: row.description,
          requiredPermissionId: row.requiredPermissionId,
          requiredPermissionKey: row.requiredPerm?.key ?? null,
          routeType: row.routeType as PageRouteTypeDTO,
          parentId: row.parentId,
          sortOrder: row.sortOrder,
          isActive: row.isActive,
          icon: row.icon,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        }
      : null;
  }
);

/*
 * Look up a page by primary key (`id`).
 * For path-based lookup, use `findActivePageByPath`.
 */
export async function findPageById(id: number): Promise<PageDTO | null> {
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
  return row
    ? {
        id: row.id,
        pathPattern: row.pathPattern,
        displayName: row.displayName,
        description: row.description,
        requiredPermissionId: row.requiredPermissionId,
        requiredPermissionKey: row.requiredPerm?.key ?? null,
        routeType: row.routeType as PageRouteTypeDTO,
        parentId: row.parentId,
        sortOrder: row.sortOrder,
        isActive: row.isActive,
        icon: row.icon,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }
    : null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Write helpers — used by services so server actions don't reach into prisma.
// ─────────────────────────────────────────────────────────────────────────────

export async function findPermissionIdByKey(key: string) {
  return prisma.permission.findUnique({
    where: { key },
    select: { id: true },
  });
}

export interface CreatePageInput {
  pathPattern: string;
  displayName: string;
  description: string | null;
  requiredPermissionId: number | null;
  routeType: PageRouteType;
  parentId: number | null;
  sortOrder: number;
  isActive: boolean;
  icon: string | null;
}

export async function createPageRecord(input: CreatePageInput) {
  return prisma.page.create({
    data: {
      pathPattern: input.pathPattern,
      displayName: input.displayName,
      description: input.description,
      requiredPermissionId: input.requiredPermissionId,
      routeType: input.routeType,
      parentId: input.parentId,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
      icon: input.icon,
    },
  });
}

export interface UpdatePageInput {
  displayName: string;
  description: string | null;
  requiredPermissionId: number | null;
  routeType: PageRouteType;
  parentId: number | null;
  sortOrder: number;
  isActive: boolean;
  icon: string | null;
}

export async function updatePageRecord(id: number, input: UpdatePageInput) {
  return prisma.page.update({
    where: { id },
    data: {
      displayName: input.displayName,
      description: input.description,
      requiredPermissionId: input.requiredPermissionId,
      routeType: input.routeType,
      parentId: input.parentId,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
      icon: input.icon,
    },
  });
}

export async function deletePageRecord(id: number) {
  return prisma.page.delete({ where: { id } });
}

import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import type { PageDTO, PageNavDTO, PageRouteTypeDTO } from '@/lib/dto/page';

// ─────────────────────────────────────────────────────────────────────────────
// Internal: row → DTO mapper
// ─────────────────────────────────────────────────────────────────────────────

function toDTO(row: {
  id: number;
  pathPattern: string;
  displayName: string;
  description: string | null;
  routeType: string;
  parentId: number | null;
  sortOrder: number;
  isActive: boolean;
  icon: string | null;
  createdAt: Date;
  updatedAt: Date;
  requiredPermissionId: number | null;
  requiredPerm: { key: string } | null;
}): PageDTO {
  return {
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
  };
}

function toNavDTO(row: {
  id: number;
  pathPattern: string;
  displayName: string;
  routeType: string;
  sortOrder: number;
  icon: string | null;
  requiredPermissionId: number | null;
  requiredPerm: { key: string } | null;
}): PageNavDTO {
  return {
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    sortOrder: row.sortOrder,
    icon: row.icon,
  };
}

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

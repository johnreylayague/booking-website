import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/prisma';
import type {
  PageDTO,
  PageNavDTO,
  PageRouteTypeDTO,
} from '@/lib/dto/page';

// ─────────────────────────────────────────────────────────────────────────────
// Internal: row → DTO mapper
// ─────────────────────────────────────────────────────────────────────────────

function toDTO(row: {
  id: string;
  pathPattern: string;
  displayName: string;
  description: string | null;
  routeType: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  requiredPermissionId: string | null;
  requiredPerm: { key: string } | null;
  requiredGroupId: string | null;
  requiredGroup: { name: string } | null;
}): PageDTO {
  return {
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    description: row.description,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    requiredGroupId: row.requiredGroupId,
    requiredGroupName: row.requiredGroup?.name ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    parentId: row.parentId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toNavDTO(row: {
  id: string;
  pathPattern: string;
  displayName: string;
  routeType: string;
  sortOrder: number;
  requiredPermissionId: string | null;
  requiredPerm: { key: string } | null;
  requiredGroupId: string | null;
  requiredGroup: { name: string } | null;
}): PageNavDTO {
  return {
    id: row.id,
    pathPattern: row.pathPattern,
    displayName: row.displayName,
    requiredPermissionId: row.requiredPermissionId,
    requiredPermissionKey: row.requiredPerm?.key ?? null,
    requiredGroupId: row.requiredGroupId,
    requiredGroupName: row.requiredGroup?.name ?? null,
    routeType: row.routeType as PageRouteTypeDTO,
    sortOrder: row.sortOrder,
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
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
      requiredGroupId: true,
      requiredGroup: { select: { name: true } },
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
      createdAt: true,
      updatedAt: true,
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
      requiredGroupId: true,
      requiredGroup: { select: { name: true } },
    },
    orderBy: [{ sortOrder: 'asc' }, { displayName: 'asc' }],
  });
  return rows.map(toDTO);
});

/**
 * Look up a single page by exact path pattern.
 */
export const getPageByPath = cache(async (pathPattern: string): Promise<PageDTO | null> => {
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
      createdAt: true,
      updatedAt: true,
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
      requiredGroupId: true,
      requiredGroup: { select: { name: true } },
    },
  });
  return row ? toDTO(row) : null;
});

/**
 * Look up a page by UUID.
 */
export async function getPageById(id: string): Promise<PageDTO | null> {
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
      createdAt: true,
      updatedAt: true,
      requiredPermissionId: true,
      requiredPerm: { select: { key: true } },
      requiredGroupId: true,
      requiredGroup: { select: { name: true } },
    },
  });
  return row ? toDTO(row) : null;
}

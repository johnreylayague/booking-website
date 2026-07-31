// DTOs for the Page table. Server-only — never expose raw Prisma models
// to client components.

export type PageRouteTypeDTO = 'UI' | 'API';

export interface PageDTO {
  id: string;
  pathPattern: string;
  displayName: string;
  description: string | null;
  /**
   * FK to auth_permission.id. Use this for joins, predicates, and server-side
   * authorization decisions. Null when no permission gate is configured.
   */
  requiredPermissionId: string | null;
  /**
   * Hydrated permission key (e.g. "pages.rbac"). The human-readable value
   * displayed in the admin UI and accepted by the form. Null when the FK
   * is null or the related permission no longer exists.
   */
  requiredPermissionKey: string | null;
  requiredGroupId: string | null;
  /** Hydrated group name for display. Null when requiredGroupId is null. */
  requiredGroupName: string | null;
  routeType: PageRouteTypeDTO;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Slim DTO for sidebar/menu rendering. No description, no timestamps.
 */
export interface PageNavDTO {
  id: string;
  pathPattern: string;
  displayName: string;
  requiredPermissionId: string | null;
  requiredPermissionKey: string | null;
  requiredGroupId: string | null;
  requiredGroupName: string | null;
  routeType: PageRouteTypeDTO;
  sortOrder: number;
}

/**
 * Result of matching a request path against the page table.
 */
export interface PageMatchDTO {
  page: PageNavDTO;
  /** True when the path matched a glob pattern (matched via `*`). */
  isPatternMatch: boolean;
}

export interface PageRbacCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

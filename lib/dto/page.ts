// DTOs for the Page table. Server-only — never expose raw Prisma models
// to client components.

export type PageRouteTypeDTO = 'UI' | 'API';

export interface PageDTO {
  id: number;
  pathPattern: string;
  displayName: string;
  description: string | null;
  /**
   * FK to auth_permission.id. Use this for joins, predicates, and server-side
   * authorization decisions. Null when no permission gate is configured.
   */
  requiredPermissionId: number | null;
  /**
   * Hydrated permission key (e.g. "pages.rbac"). The human-readable value
   * displayed in the admin UI and accepted by the form. Null when the FK
   * is null or the related permission no longer exists.
   */
  requiredPermissionKey: string | null;
  routeType: PageRouteTypeDTO;
  parentId: number | null;
  sortOrder: number;
  isActive: boolean;
  /**
   * Lucide-react icon key (e.g. "dashboard", "shield"). Resolved to a
   * React component by `lib/icons/page-icons.ts`. Null falls back to
   * `LayoutDashboard` in the sidebar.
   */
  icon: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Slim DTO for sidebar/menu rendering. No description, no timestamps.
 */
export interface PageNavDTO {
  id: number;
  pathPattern: string;
  displayName: string;
  requiredPermissionId: number | null;
  requiredPermissionKey: string | null;
  routeType: PageRouteTypeDTO;
  sortOrder: number;
  icon: string | null;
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

/**
 * Map of `pathPattern` → nav entry, for O(1) sidebar lookups by path.
 * Plain object (not `Map`) so it's JSON-serializable for client
 * components / `useState` payloads.
 */
export type PageNavByPath = Record<string, PageNavDTO>;

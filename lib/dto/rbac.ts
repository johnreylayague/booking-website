// DTOs returned by lib/queries/rbac.ts — never expose raw Prisma models
// to client components. Server-only; do not import from client code.

export interface PermissionDTO {
  id: number;
  resource: string;
  action: string;
  key: string;
  createdAt: string;
  roleCount: number;
}

export interface PermissionOption {
  id: number;
  resource: string;
  action: string;
  key: string;
}

export interface RoleListDTO {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  permissionCount: number;
  userCount: number;
  groupCount: number;
}

export interface RoleDetailDTO extends RoleListDTO {
  permissionIds: number[];
}

export interface RoleOption {
  id: number;
  slug: string;
  name: string;
}

export interface GroupListDTO {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  userCount: number;
  roleCount: number;
}

export interface GroupDetailDTO extends GroupListDTO {
  roleIds: number[];
  userIds: string[];
}

export interface GroupOption {
  id: number;
  slug: string;
  name: string;
}

export interface UserLookupDTO {
  id: string;
  email: string;
  name: string;
}

export interface UserAssignmentsDTO {
  id: string;
  email: string;
  name: string;
  /**
   * Direct role IDs — userRoles (bypasses groups).
   */
  directRoleIds: number[];
  /**
   * Direct group IDs — userGroups.
   */
  directGroupIds: number[];
  /**
   * Roles reachable through group membership (deduplicated).
   * Read-only projection — not editable.
   */
  inheritedRoleIds: number[];
  /**
   * Total effective permission count (display only).
   */
  effectivePermissionCount: number;
}

export interface RbacCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}
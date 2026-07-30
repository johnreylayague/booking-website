// DTOs returned by lib/queries/rbac.ts — never expose raw Prisma models
// to client components. Server-only; do not import from client code.

export interface PermissionDTO {
  id: string;
  resource: string;
  action: string;
  key: string;
  createdAt: string;
  roleCount: number;
}

export interface PermissionOption {
  id: string;
  resource: string;
  action: string;
  key: string;
}

export interface RoleListDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  permissionCount: number;
  userCount: number;
  groupCount: number;
}

export interface RoleDetailDTO extends RoleListDTO {
  permissionIds: string[];
}

export interface RoleOption {
  id: string;
  slug: string;
  name: string;
}

export interface GroupListDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  createdAt: string;
  userCount: number;
  roleCount: number;
}

export interface GroupDetailDTO extends GroupListDTO {
  roleIds: string[];
  userIds: string[];
}

export interface GroupOption {
  id: string;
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
  directRoleIds: string[];
  /**
   * Direct group IDs — userGroups.
   */
  directGroupIds: string[];
  /**
   * Roles reachable through group membership (deduplicated).
   * Read-only projection — not editable.
   */
  inheritedRoleIds: string[];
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
// rbac-policy — transaction-scoped policy DTOs and admin-rbac service types.
// The local `RbacCapabilities` re-declaration in services/admin-rbac-service.ts
// was removed; callers should import from `@/types/rbac` instead.

import type {
  GroupOption,
  GroupListDTO,
  PermissionOption,
  PermissionDTO,
  RbacCapabilities,
  RoleListDTO,
  RoleOption,
  UserAssignmentsDTO,
  UserLookupDTO,
} from './rbac';
import type { PaginatedResult } from './pagination';

// Re-export for consumers that import via the rbac-policy entry point.
export type {
  RbacCapabilities,
  PermissionOption,
  RoleOption,
  GroupOption,
  UserLookupDTO,
};

export interface UserGroupAndRoleIds {
  userGroupIds: number[];
  userRoleIds: number[];
}

export interface ManagerCandidate {
  userId: string;
  fullName: string;
  email: string;
}

export interface RbacLookups {
  permissionsLookup: PermissionOption[];
  rolesLookup: RoleOption[];
  groupsLookup: GroupOption[];
  usersLookup: UserLookupDTO[];
}

export interface RbacTabData {
  permissions?: PaginatedResult<PermissionDTO>;
  roles?: PaginatedResult<RoleListDTO>;
  groups?: PaginatedResult<GroupListDTO>;
  users?: PaginatedResult<UserAssignmentsDTO>;
}

export interface AdminRbacPageData extends RbacLookups, RbacTabData {}

export type GetAdminRbacPageDataResult =
  | { success: true; data: AdminRbacPageData }
  | { success: false; error: string };

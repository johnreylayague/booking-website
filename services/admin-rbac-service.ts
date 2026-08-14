import 'server-only';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { can } from '@/services/permission-service';
import { requireActionPermission } from '@/actions/auth-actions';
import { QueryError } from '@/lib/errors';
import {
  getPermissions,
  getRoles,
  getGroups,
  getUsersWithAssignments,
  getPermissionsLookup,
  getRolesLookup,
  getGroupsLookup,
  getUsersLookup,
} from '@/lib/queries/rbac';
import type {
  PermissionOption,
  RoleOption,
  GroupOption,
  UserLookupDTO,
} from '@/lib/dto/rbac';
import type { PaginatedResult } from '@/lib/types';
import type {
  PermissionDTO,
  RoleListDTO,
  GroupListDTO,
  UserAssignmentsDTO,
} from '@/lib/dto/rbac';

type RbacTab = 'roles' | 'permissions' | 'groups' | 'users';

export interface RbacCapabilities {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export interface RbacLookups {
  permissionsLookup: PermissionOption[];
  rolesLookup: RoleOption[];
  groupsLookup: GroupOption[];
  usersLookup: UserLookupDTO[];
}

export interface RbacTabData {
  roles?: PaginatedResult<RoleListDTO>;
  permissions?: PaginatedResult<PermissionDTO>;
  groups?: PaginatedResult<GroupListDTO>;
  users?: PaginatedResult<UserAssignmentsDTO>;
}

export interface AdminRbacPageData extends RbacLookups {
  capabilities: RbacCapabilities;
  tab: RbacTab;
  page: number;
  pageSize: number;
  search: string;
  tabData: RbacTabData;
}

export async function getAdminRbacPageData(params: {
  tab: RbacTab;
  page: number;
  pageSize: number;
  search: string;
}): Promise<AdminRbacPageData> {
  const { tab, page, pageSize, search } = params;

  // Auth + capabilities
  const user = await requireActionPermission(PERMISSIONS.RBAC_VIEW);
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(user.id, PERMISSIONS.RBAC_CREATE),
    can(user.id, PERMISSIONS.RBAC_UPDATE),
    can(user.id, PERMISSIONS.RBAC_DELETE),
  ]);
  const capabilities = { canCreate, canUpdate, canDelete };

  // Always-fetch lookups
  let permissionsLookup: PermissionOption[];
  let rolesLookup: RoleOption[];
  let groupsLookup: GroupOption[];
  let usersLookup: UserLookupDTO[];

  try {
    [permissionsLookup, rolesLookup, groupsLookup, usersLookup] = await Promise.all([
      getPermissionsLookup(),
      getRolesLookup(),
      getGroupsLookup(),
      getUsersLookup(),
    ]);
  } catch (error) {
    throw new QueryError(
      `getAdminRbacPageData failed (lookups): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  // Per-tab fetch
  const tabData: RbacTabData = {};
  try {
    if (tab === 'roles') {
      tabData.roles = await getRoles({ page, pageSize, search });
    } else if (tab === 'permissions') {
      tabData.permissions = await getPermissions({ page, pageSize, search });
    } else if (tab === 'groups') {
      tabData.groups = await getGroups({ page, pageSize, search });
    } else if (tab === 'users') {
      tabData.users = await getUsersWithAssignments({ page, pageSize, search });
    }
  } catch (error) {
    throw new QueryError(
      `getAdminRbacPageData failed (${tab} tab): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return {
    capabilities,
    tab,
    page,
    pageSize,
    search,
    tabData,
    permissionsLookup,
    rolesLookup,
    groupsLookup,
    usersLookup,
  };
}

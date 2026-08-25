import 'server-only';
import { PERMISSIONS } from '@/constants/permissions';
import { can, requirePermission } from '@/services/permission-service';
import {
  getPermissions,
  getRoles,
  getGroups,
  getUsersWithAssignments,
  getPermissionsLookup,
  getRolesLookup,
  getGroupsLookup,
  getUsersLookup,
  getRoleById,
  getGroupById,
  getUserDirectAccess,
} from '@/data/permissions-dto';
import type {
  PermissionOption,
  RoleOption,
  GroupOption,
  UserLookupDTO,
} from '@/types/rbac';
import type { PaginatedResult } from '@/types/pagination';
import type {
  PermissionDTO,
  RoleListDTO,
  GroupListDTO,
  UserAssignmentsDTO,
} from '@/types/rbac';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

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

export type GetAdminRbacPageDataResult =
  | SuccessResult<AdminRbacPageData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getAdminRbacPageData(params: {
  tab: RbacTab;
  page: number;
  pageSize: number;
  search: string;
}): Promise<GetAdminRbacPageDataResult> {
  const { tab, page, pageSize, search } = params;

  // Auth + capabilities
  const perm = await requirePermission(PERMISSIONS.RBAC_VIEW);
  if (perm.type !== ActionResult.SUCCESS) {
    return {
      type: perm.type,
      data: null,
      message: perm.message,
    };
  }
  const user = perm.data;
  const [canCreate, canUpdate, canDelete] = await Promise.all([
    can(user.id, PERMISSIONS.RBAC_CREATE),
    can(user.id, PERMISSIONS.RBAC_UPDATE),
    can(user.id, PERMISSIONS.RBAC_DELETE),
  ]);
  const capabilities = { canCreate, canUpdate, canDelete };

  try {
    // Always-fetch lookups
    const [permissionsLookup, rolesLookup, groupsLookup, usersLookup] =
      await Promise.all([
        getPermissionsLookup(),
        getRolesLookup(),
        getGroupsLookup(),
        getUsersLookup(),
      ]);

    // Per-tab fetch
    const tabData: RbacTabData = {};
    if (tab === 'roles') {
      tabData.roles = await getRoles({ page, pageSize, search });
    } else if (tab === 'permissions') {
      tabData.permissions = await getPermissions({ page, pageSize, search });
    } else if (tab === 'groups') {
      tabData.groups = await getGroups({ page, pageSize, search });
    } else if (tab === 'users') {
      tabData.users = await getUsersWithAssignments({ page, pageSize, search });
    }

    return {
      type: ActionResult.SUCCESS,
      data: {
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
      },
      message: 'RBAC data loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: `getAdminRbacPageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Read a single role's permission IDs by role id — used by
 * `fetchRoleDetailAction`. Re-exported so the action layer does not reach
 * into `data/`.
 */
export const getRoleByIdForRbacRead = getRoleById;

/**
 * Read a single group's role IDs and user IDs — used by
 * `fetchGroupDetailAction`. Re-exported so the action layer does not reach
 * into `data/`.
 */
export const getGroupByIdForRbacRead = getGroupById;

/**
 * Read a user's direct group/role IDs — used by
 * `fetchUserDirectAccessAction`. Re-exported so the action layer does not
 * reach into `data/`.
 */
export const getUserDirectAccessForRbacRead = getUserDirectAccess;

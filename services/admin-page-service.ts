import 'server-only';
import type { PageDTO } from '@/types/page';
import type { GroupOption, PermissionOption } from '@/types/rbac';
import { getPagesForAdminPage } from '@/services/page-service';
import { getPermissionsLookup, getGroupsLookup } from '@/data/permissions-dto';
import {
  findPermissionIdByKey,
  createPageRecord,
  updatePageRecord,
  deletePageRecord,
  type CreatePageInput,
  type UpdatePageInput,
} from '@/data/page-dto';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/utils/action-result';

export interface AdminPageServiceData {
  pages: PageDTO[];
  total: number;
  totalPages: number;
  permissionsLookup: PermissionOption[];
  groupsLookup: GroupOption[];
}

export type GetAdminPageServiceDataResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: AdminPageServiceData;
      message: string;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; data: null; message: string }
  | { type: typeof ActionResult.FORBIDDEN; data: null; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminPageServiceData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminPageServiceDataResult> {
  const perm = await requirePermission(PERMISSIONS.RBAC_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const pagesResult = await getPagesForAdminPage(params);
    const permissionsLookup = await getPermissionsLookup();
    const groupsLookup = await getGroupsLookup();

    // Permission denied at the inner layer — parent layout already gated, so
    // returning an empty page set is the safe degradation.
    if ('type' in pagesResult && pagesResult.type !== ActionResult.SUCCESS) {
      console.error(
        'getAdminPageServiceData: permission denied:',
        pagesResult.message
      );
      return {
        type: ActionResult.SUCCESS,
        data: {
          pages: [],
          total: 0,
          totalPages: 0,
          permissionsLookup,
          groupsLookup,
        },
        message: 'Pages unavailable.',
      };
    }

    if ('type' in pagesResult) {
      // `RequirePermissionResult.SUCCESS` — shouldn't reach here because the
      // parent layout gates `/admin/pages`; degrade to empty page set.
      return {
        type: ActionResult.SUCCESS,
        data: {
          pages: [],
          total: 0,
          totalPages: 0,
          permissionsLookup,
          groupsLookup,
        },
        message: 'Pages unavailable.',
      };
    }

    return {
      type: ActionResult.SUCCESS,
      data: {
        pages: pagesResult.items,
        total: pagesResult.total,
        totalPages: pagesResult.totalPages,
        permissionsLookup,
        groupsLookup,
      },
      message: 'Pages loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message: `getAdminPageServiceData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Write-side helpers — option B (service functions). Action wraps in try/catch.
 * Defense-in-depth: action layer checks first; requirePermission is cached.
 */
export async function createPageForAdmin(input: CreatePageInput) {
  const perm = await requirePermission(PERMISSIONS.RBAC_CREATE);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return createPageRecord(input);
}

export async function updatePageForAdmin(id: number, input: UpdatePageInput) {
  const perm = await requirePermission(PERMISSIONS.RBAC_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return updatePageRecord(id, input);
}

export async function deletePageForAdmin(id: number) {
  const perm = await requirePermission(PERMISSIONS.RBAC_DELETE);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return deletePageRecord(id);
}

/**
 * Read-side — option A (plain re-export). No logic to add.
 */
export { findPermissionIdByKey };

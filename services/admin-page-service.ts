import 'server-only';
import type { PageDTO } from '@/types/page';
import type { PermissionOption } from '@/types/rbac';
import { getPagesForAdminPage } from '@/services/page-service';
import { getPermissionsLookup } from '@/data/permissions-dto';
import {
  findPermissionIdByKey,
  createPageRecord,
  updatePageRecord,
  deletePageRecord,
  type CreatePageInput,
  type UpdatePageInput,
} from '@/data/page-dto';
import { ActionResult } from '@/utils/action-result';

export interface AdminPageServiceData {
  pages: PageDTO[];
  total: number;
  totalPages: number;
  permissionsLookup: PermissionOption[];
}

export type GetAdminPageServiceDataResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: AdminPageServiceData;
      message: string;
    }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminPageServiceData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminPageServiceDataResult> {
  try {
    const pagesResult = await getPagesForAdminPage(params);
    const permissionsLookup = await getPermissionsLookup();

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
 */
export async function createPageForAdmin(input: CreatePageInput) {
  return createPageRecord(input);
}

export async function updatePageForAdmin(id: number, input: UpdatePageInput) {
  return updatePageRecord(id, input);
}

export async function deletePageForAdmin(id: number) {
  return deletePageRecord(id);
}

/**
 * Read-side — option A (plain re-export). No logic to add.
 */
export { findPermissionIdByKey };

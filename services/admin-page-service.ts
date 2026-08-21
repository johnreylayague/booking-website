import 'server-only';
import type { PageDTO } from '@/lib/dto/page';
import type { PermissionOption } from '@/lib/dto/rbac';
import { QueryError } from '@/lib/errors';
import { getPagesForAdminPage } from '@/services/page-service';
import { getPermissionsLookup } from '@/data/permissions-dto';
import { ActionResult } from '@/lib/utils/action-result';

export interface AdminPageServiceData {
  pages: PageDTO[];
  total: number;
  totalPages: number;
  permissionsLookup: PermissionOption[];
}

export async function getAdminPageServiceData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<AdminPageServiceData> {
  let permissionsLookup: PermissionOption[];

  // getPagesForAdminPage has internal withErrorHandling — call directly.
  // getPermissionsLookup has none — wrap it.
  const pagesResult = await getPagesForAdminPage(params);

  if ('type' in pagesResult && pagesResult.type !== ActionResult.SUCCESS) {
    // Permission denied at the inner layer — parent layout already gated, so
    // returning an empty page set is the safe degradation.
    console.error('getAdminPageServiceData: permission denied:', pagesResult.message);
    return {
      pages: [],
      total: 0,
      totalPages: 0,
      permissionsLookup: [],
    };
  }

  try {
    permissionsLookup = await getPermissionsLookup();
  } catch (error) {
    throw new QueryError(
      `getAdminPageServiceData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  if ('type' in pagesResult) {
    // `RequirePermissionResult.SUCCESS` — shouldn't reach here because the
    // parent layout gates `/admin/pages`; degrade to empty page set.
    return {
      pages: [],
      total: 0,
      totalPages: 0,
      permissionsLookup,
    };
  }

  return {
    pages: pagesResult.items,
    total: pagesResult.total,
    totalPages: pagesResult.totalPages,
    permissionsLookup,
  };
}

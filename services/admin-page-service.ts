import 'server-only';
import type { PageDTO } from '@/lib/dto/page';
import type { PermissionOption } from '@/lib/dto/rbac';
import { QueryError } from '@/lib/errors';
import { getPagesForAdminPage } from '@/services/page-service';
import { getPermissionsLookup } from '@/lib/queries/rbac';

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

  try {
    permissionsLookup = await getPermissionsLookup();
  } catch (error) {
    throw new QueryError(
      `getAdminPageServiceData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return {
    pages: pagesResult.items,
    total: pagesResult.total,
    totalPages: pagesResult.totalPages,
    permissionsLookup,
  };
}

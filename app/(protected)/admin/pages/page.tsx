import { getSessionUserDTO } from '@/data/auth';
import { getPagesForAdminPage, getPageRbacCapabilities } from '@/services/page-service';
import { getPermissionsLookup } from '@/lib/queries/rbac';
import { withErrorHandling } from '@/lib/queries/errors';
import { PagesTab } from './_components/pages-tab';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminPagesPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/pages') which checks the Page table row.
  const user = await getSessionUserDTO();
  if (!user) {
    // Parent layout already redirects, but guard for type narrowing.
    throw new Error('Unreachable');
  }

  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10)),
  );
  const search = params.search ?? '';

  const userId = user.id;
  const capabilities = await getPageRbacCapabilities(userId);

  const paginatedResult = await withErrorHandling(
    () => getPagesForAdminPage({ page, pageSize, search }),
    'getPagesForAdminPage',
  );
  const { items: pages, total, totalPages } = paginatedResult;

  // Permission options power the selectable list in the Add/Edit Page dialog
  // (mirrors the /admin/rbac permissions modal).
  const permissionsLookup = await withErrorHandling(
    getPermissionsLookup,
    'getPermissionsLookup',
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pages</h1>
        <p className="text-muted-foreground">
          Manage which URL requires which permission. The universal
          page-access gate reads from this table.
        </p>
      </div>

      <PagesTab
        pages={pages}
        page={page}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        search={search}
        permissionsLookup={permissionsLookup}
        capabilities={capabilities}
      />
    </div>
  );
}

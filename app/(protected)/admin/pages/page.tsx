import { getSessionUserDTO } from '@/data/auth';
import { getPageRbacCapabilities } from '@/services/page-service';
import { PagesTab } from './_components/pages-tab';
import { getAdminPageServiceData } from '@/services/admin-page-service';
import { ActionResult } from '@/lib/utils/action-result';
import type { PageRbacCapabilities } from '@/data/page';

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

  const result = await getAdminPageServiceData({ page, pageSize, search });
  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }
  const { pages, total, totalPages, permissionsLookup } = result.data;
  const capabilitiesResult = await getPageRbacCapabilities(user.id);
  const capabilities: PageRbacCapabilities =
    'type' in capabilitiesResult && capabilitiesResult.type !== ActionResult.SUCCESS
      ? { canCreate: false, canUpdate: false, canDelete: false }
      : 'type' in capabilitiesResult
        ? { canCreate: false, canUpdate: false, canDelete: false }
        : capabilitiesResult;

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

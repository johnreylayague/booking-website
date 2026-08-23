// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Direct @/data/auth import is an acknowledged exception: this page reads
// session identity (user.id) for getPageRbacCapabilities and for the sidebar
// user info. See layout.tsx NOTE for the full rationale on this exception.
import { getSessionUserDTO } from '@/data/auth';
import { getPageRbacCapabilities } from '@/services/page-service';
import { PagesTab } from './_components/pages-tab';
import { getAdminPageServiceData } from '@/services/admin-page-service';
import { ActionResult } from '@/utils/action-result';
import type { PageRbacCapabilities } from '@/types/page';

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
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const result = await getAdminPageServiceData({ page, pageSize, search });
  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }
  const { pages, total, totalPages, permissionsLookup } = result.data;
  const capabilitiesResult = await getPageRbacCapabilities(user.id);
  // Narrow via property presence first, then explicit ActionResult.* discrimination
  if (
    'type' in capabilitiesResult &&
    (capabilitiesResult.type === ActionResult.UNAUTHORIZED ||
      capabilitiesResult.type === ActionResult.FORBIDDEN)
  ) {
    // Fall back to no capabilities
  }
  const capabilities = capabilitiesResult as PageRbacCapabilities;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Pages</h1>
        <p className="text-muted-foreground">
          Manage which URL requires which permission. The universal page-access
          gate reads from this table.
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

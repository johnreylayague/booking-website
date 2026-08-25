// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Direct @/data/auth import is an acknowledged exception: this page reads
// session identity (user.id) for getPageRbacCapabilities and for the sidebar
// user info. See layout.tsx NOTE for the full rationale on this exception.
import { getSessionUserDTO } from '@/data/auth';
import { getPageRbacCapabilities } from '@/services/page-service';
import { PagesTab } from './_components/pages-tab';
import { getAdminPageServiceData } from '@/services/admin-page-service';
import { ActionResult } from '@/utils/action-result';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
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
    // Parent layout already redirects, but guard for type narrowing. This
    // throw is a defensive assertion for TS — it is never actually executed
    // and is NOT part of the throw-to-boundary anti-pattern.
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
    return <UnexpectedError message={result.message} />;
  }
  const { pages, total, totalPages, permissionsLookup } = result.data;

  // getPageRbacCapabilities returns either PageRbacCapabilities (plain object,
  // no `type` field) OR a RequirePermissionResult (discriminated by `type`).
  // Discriminate via `'type' in` so TS narrows without an `as` cast.
  // UNAUTHORIZED/FORBIDDEN fall back to "no edit permissions"; the user
  // can still view the page list.
  const capabilitiesResult = await getPageRbacCapabilities(user.id);
  let capabilities: PageRbacCapabilities;
  if ('type' in capabilitiesResult) {
    capabilities = { canCreate: false, canUpdate: false, canDelete: false };
  } else {
    capabilities = capabilitiesResult;
  }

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

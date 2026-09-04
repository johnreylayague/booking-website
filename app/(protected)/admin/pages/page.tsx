import type { PageRbacCapabilities } from '@/types/page';
import { getSessionUserDTO } from '@/services/page-service';
import { getPageRbacCapabilities } from '@/services/page-service';
import { PagesTab } from './_components/pages-tab';
import { getAdminPageServiceData } from '@/services/admin-page-service';
import { ActionResult } from '@/utils/action-result';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { ADMIN_LOGIN_HREF } from '@/constants/routes';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/constants/pagination';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

export default async function AdminPagesPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/pages') which checks the Page table row.
  const user = await getSessionUserDTO();
  // Parent layout already redirects, but assert for type narrowing.
  if (!user) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }

  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(
      MAX_PAGE_SIZE,
      parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10)
    )
  );
  const search = params.search ?? '';

  const result = await getAdminPageServiceData({ page, pageSize, search });
  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }
  const { pages, total, totalPages, permissionsLookup, groupsLookup } =
    result.data;

  // getPageRbacCapabilities returns SuccessResult<PageRbacCapabilities> |
  // RequirePermissionResult. Guards follow the standard error-ui-pattern.
  const capabilitiesResult = await getPageRbacCapabilities(user.id);
  if (capabilitiesResult.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (capabilitiesResult.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (capabilitiesResult.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={capabilitiesResult.message} />;
  }
  // RequirePermissionResult includes SuccessResult<SessionUserDTO> and
  // SuccessResult<PageRbacCapabilities> — both have type: SUCCESS.
  // After the guards, access .data with a type assertion.
  const capabilities = (capabilitiesResult as { data: PageRbacCapabilities })
    .data;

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
        groupsLookup={groupsLookup}
        capabilities={capabilities}
      />
    </div>
  );
}

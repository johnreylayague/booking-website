import { Table, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AddCourtDialog } from './_components/add-court-dialog';
import { AdminPaginationClient } from '@/app/(protected)/admin/_components/admin-pagination-client';
import { CourtsSearch } from './_components/courts-search';
import { CourtsTable } from './_components/courts-table';
import { getAdminCourtsPageData } from '@/services/admin-court-service';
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

export default async function AdminCourtsPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/courts') which checks the Page table row.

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

  const result = await getAdminCourtsPageData({ page, pageSize, search });
  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }
  const { courts, total, totalPages, venues, sportTypes } = result.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Courts</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove courts from your venues
          </p>
        </div>

        <AddCourtDialog venues={venues} sportTypes={sportTypes} />
      </div>

      <CourtsSearch />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Sport</TableHead>
              <TableHead>Venue</TableHead>
              <TableHead>Price</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <CourtsTable
            courts={courts}
            venues={venues}
            sportTypes={sportTypes}
            search={search}
          />
        </Table>
      </div>

      <AdminPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

import { Table, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AddVenueDialog } from './_components/add-venue-dialog';
import { VenuesPaginationClient } from './_components/venues-pagination-client';
import { VenuesSearch } from './_components/venues-search';
import { VenuesTable } from './_components/venues-table';
import { getAdminVenuePageData } from '@/services/admin-venue-service';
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

export default async function AdminVenuesPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/venues') which checks the Page table row.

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

  const result = await getAdminVenuePageData({ page, pageSize, search });
  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }
  const { venues, total, totalPages } = result.data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Venues</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove venues from your system
          </p>
        </div>

        <AddVenueDialog />
      </div>

      <VenuesSearch />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Courts</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <VenuesTable venues={venues} search={search} />
        </Table>
      </div>

      <VenuesPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

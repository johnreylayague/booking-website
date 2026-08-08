import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddCourtDialog } from './_components/add-court-dialog';
import { CourtActionsCell } from './_components/court-actions-cell';
import { AdminCourtsMap } from './_components/admin-courts-map';
import { getCourts } from '@/lib/queries/court';
import { getVenues } from '@/lib/queries/venue';
import { getSportTypes } from '@/lib/queries/sport-type';
import { withErrorHandling } from '@/lib/queries/errors';
import { CourtsPaginationClient } from './_components/courts-pagination-client';
import { CourtsSearch } from './_components/courts-search';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminCourtsPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/courts') which checks the Page table row.

  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const [paginatedResult, venues, sportTypes] = await Promise.all([
    withErrorHandling(() => getCourts({ page, pageSize, search }), 'getCourts'),
    withErrorHandling(getVenues, 'getVenues'),
    withErrorHandling(getSportTypes, 'getSportTypes'),
  ]);

  const { items: courts, total, totalPages } = paginatedResult;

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

      <AdminCourtsMap courts={courts} venues={venues} />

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
          <TableBody>
            {courts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  {search
                    ? `No courts found for "${search}"`
                    : 'No courts found'}
                </TableCell>
              </TableRow>
            ) : (
              courts.map((court) => (
                <TableRow key={court.id} data-court-id={court.id}>
                  <TableCell className="font-medium">{court.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{court.sport}</Badge>
                  </TableCell>
                  <TableCell>
                    {venues.find((v) => v.uuid === court.venueUuid)?.name ||
                      'Unknown'}
                  </TableCell>
                  <TableCell>${court.pricePerHour.toFixed(2)}/hr</TableCell>
                  <TableCell className="text-right">
                    <CourtActionsCell
                      court={court}
                      venues={venues}
                      sportTypes={sportTypes}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <CourtsPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

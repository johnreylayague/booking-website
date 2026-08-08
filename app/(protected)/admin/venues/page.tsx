import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddVenueDialog } from './_components/add-venue-dialog';
import { VenueActionsCell } from './_components/venue-actions-cell';
import { getVenuesPaginated } from '@/lib/queries/venue';
import { withErrorHandling } from '@/lib/queries/errors';
import { VenuesPaginationClient } from './_components/venues-pagination-client';
import { VenuesSearch } from './_components/venues-search';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminVenuesPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/venues') which checks the Page table row.

  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const paginatedResult = await withErrorHandling(
    () => getVenuesPaginated({ page, pageSize, search }),
    'getVenuesPaginated'
  );

  const { items: venues, total, totalPages } = paginatedResult;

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
          <TableBody>
            {venues.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center">
                  {search
                    ? `No venues found for "${search}"`
                    : 'No venues found'}
                </TableCell>
              </TableRow>
            ) : (
              venues.map((venue) => {
  return (
                <TableRow key={venue.id}>
                  <TableCell className="font-medium">{venue.name}</TableCell>
                  <TableCell>{venue.address}</TableCell>
                  <TableCell>{venue.location}</TableCell>
                  <TableCell>{venue.courtCount}</TableCell>
                  <TableCell className="text-right">
                    <VenueActionsCell venue={venue} />
                  </TableCell>
                </TableRow>
              );
})
            )}
          </TableBody>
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

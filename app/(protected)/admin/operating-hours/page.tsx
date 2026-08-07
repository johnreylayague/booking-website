import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddOperatingHoursDialog } from './_components/add-operating-hours-dialog';
import { OperatingHoursActionsCell } from './_components/operating-hours-actions-cell';
import { getOperatingHours } from '@/lib/queries/operating-hours';
import { getCourts } from '@/lib/queries/court';
import { withErrorHandling } from '@/lib/queries/errors';
import { OperatingHoursPaginationClient } from './_components/operating-hours-pagination-client';
import { OperatingHoursSearch } from './_components/operating-hours-search';
import { DAYS } from '@/constants/booking';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminOperatingHoursPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/operating-hours') which checks the Page table row.

  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const [paginatedResult, courtsResult] = await Promise.all([
    withErrorHandling(
      () => getOperatingHours({ page, pageSize, search }),
      'getOperatingHours'
    ),
    withErrorHandling(() => getCourts({ page: 1, pageSize: 1000, search: '' }), 'getCourts'),
  ]);

  const { items: operatingHours, total, totalPages } = paginatedResult;
  const courts = courtsResult.items.map((c) => {
  return ({ uuid: c.uuid, name: c.name });
});

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Operating Hours</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove operating hours for your courts
          </p>
        </div>

        <AddOperatingHoursDialog courts={courts} />
      </div>

      <OperatingHoursSearch />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Day</TableHead>
              <TableHead>Court</TableHead>
              <TableHead>Open Time</TableHead>
              <TableHead>Close Time</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {operatingHours.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  {search
                    ? `No operating hours found for "${search}"`
                    : 'No operating hours found'}
                </TableCell>
              </TableRow>
            ) : (
              operatingHours.map((oh) => {
  return (
                <TableRow key={oh.uuid}>
                  <TableCell className="font-medium">
                    {DAYS[oh.dayOfWeek]}
                  </TableCell>
                  <TableCell>{oh.courtName}</TableCell>
                  <TableCell>{oh.closed ? '—' : oh.openTime}</TableCell>
                  <TableCell>{oh.closed ? '—' : oh.closeTime}</TableCell>
                  <TableCell>
                    <Badge variant={oh.closed ? 'destructive' : 'outline'}>
                      {oh.closed ? 'Closed' : 'Open'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <OperatingHoursActionsCell
                      operatingHour={oh}
                      courts={courts}
                    />
                  </TableCell>
                </TableRow>
              );
})
            )}
          </TableBody>
        </Table>
      </div>

      <OperatingHoursPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AddSportTypeDialog } from './_components/add-sport-type-dialog';
import { SportTypeActionsCell } from './_components/sport-type-actions-cell';
import { getSportTypesPaginated } from '@/lib/queries/sport-type';
import { withErrorHandling } from '@/lib/queries/errors';
import { SportTypesPaginationClient } from './_components/sport-types-pagination-client';
import { SportTypesSearch } from './_components/sport-types-search';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminSportTypesPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/sport-types') which checks the Page table row.

  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const paginatedResult = await withErrorHandling(
    () => getSportTypesPaginated({ page, pageSize, search }),
    'getSportTypesPaginated'
  );

  const { items: sportTypes, total, totalPages } = paginatedResult;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Manage Sport Types</h1>
          <p className="text-muted-foreground">
            Add, edit, or remove sport types from your system
          </p>
        </div>

        <AddSportTypeDialog />
      </div>

      <SportTypesSearch />

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Courts</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sportTypes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  {search
                    ? `No sport types found for "${search}"`
                    : 'No sport types found'}
                </TableCell>
              </TableRow>
            ) : (
              sportTypes.map((sportType) => {
                return (
                  <TableRow key={sportType.id}>
                    <TableCell className="font-medium">{sportType.name}</TableCell>
                    <TableCell>{sportType.description ?? '—'}</TableCell>
                    <TableCell>{sportType.courtCount}</TableCell>
                    <TableCell className="text-right">
                      <SportTypeActionsCell sportType={sportType} />
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <SportTypesPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

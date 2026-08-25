import { getAdminBookingsPage } from '@/services/booking-service';
import { ActionResult } from '@/utils/action-result';
import { BookingsTable } from './bookings-table';
import { BookingsSearch } from './_components/bookings-search';
import { DataTablePagination } from '@/app/(protected)/admin/_components/pagination/data-table-pagination';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminBookingsPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/bookings') which checks the Page table row.

  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const result = await getAdminBookingsPage({
    page,
    pageSize,
    search,
  });
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }
  const {
    items: bookings,
    total,
    totalPages,
  } = result.data ?? { items: [], total: 0, totalPages: 0 };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Bookings</h1>
        <p className="text-muted-foreground">
          View and manage all court bookings
        </p>
      </div>

      <BookingsSearch />
      <BookingsTable bookings={bookings} />
      <DataTablePagination
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

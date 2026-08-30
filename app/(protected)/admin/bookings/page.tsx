import { getAdminBookingsPage } from '@/services/booking-service';
import { ActionResult } from '@/utils/action-result';
import { BookingsTable } from './bookings-table';
import { BookingsSearch } from './_components/bookings-search';
import { AdminPaginationClient } from '@/app/(protected)/admin/_components/admin-pagination-client';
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

export default async function AdminBookingsPage({ searchParams }: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/bookings') which checks the Page table row.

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

  const result = await getAdminBookingsPage({
    page,
    pageSize,
    search,
  });
  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={ADMIN_LOGIN_HREF} />;
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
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
      <AdminPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

import { getAdminBookingsAction } from "@/lib/actions/admin-bookings-actions";
import { BookingsTable } from "./bookings-table";
import { BookingsSearch } from "./_components/bookings-search";
import { BookingsPaginationClient } from "./_components/bookings-pagination-client";
import { requirePermission } from "@/lib/auth/actions";
import { PERMISSIONS } from "@/lib/auth/permissions-seed";

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 10;

export default async function AdminBookingsPage({ searchParams }: PageProps) {
  await requirePermission(PERMISSIONS.PAGES_BOOKINGS);

  const params = await searchParams;

  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';

  const { items: bookings, total, totalPages } = await getAdminBookingsAction({
    page,
    pageSize,
    search,
  });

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
      <BookingsPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

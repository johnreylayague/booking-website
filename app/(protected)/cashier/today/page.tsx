import { getCashierBookingsAction } from '@/actions/cashier-booking-actions';
import { VENUE_TZ_OFFSET_MINUTES } from '@/lib/dto/booking';
import { CashierBookingsFilters } from '../booking-list/_components/cashier-bookings-filters';
import { CashierBookingsTable } from '../booking-list/_components/cashier-bookings-table';
import { CashierBookingsPagination } from '../booking-list/_components/cashier-bookings-pagination';
import type { CashierRowStatus } from '@/lib/dto/booking';

interface PageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    status?: string;
  }>;
}

const DEFAULT_PAGE_SIZE = 20;

function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + VENUE_TZ_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

const VALID_STATUSES = ['all', 'upcoming', 'CHECKED_IN', 'NO_SHOW', 'CANCELLED', 'COMPLETED', 'REFUNDED'] as const;
type ValidStatus = typeof VALID_STATUSES[number];

export default async function CashierTodayPage({
  searchParams,
}: PageProps) {
  const params = await searchParams;
  const date = todayInVenueTz();
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );
  const search = params.search ?? '';
  // Default to 'upcoming' on today's page
  const rawStatus = params.status ?? 'upcoming';
  const status: CashierRowStatus | 'all' =
    (VALID_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as ValidStatus)
      : 'upcoming';

  const { items, total, totalPages } = await getCashierBookingsAction({
    date,
    page,
    pageSize,
    search,
    status,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Today&apos;s Arrivals</h1>
        <p className="text-muted-foreground">
          Monitor today&apos;s check-ins and arrivals
        </p>
      </div>

      <CashierBookingsFilters />
      <CashierBookingsTable bookings={items} />
      <CashierBookingsPagination
        page={page}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

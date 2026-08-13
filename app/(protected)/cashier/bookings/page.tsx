import { redirect } from 'next/navigation';
import { getCashierBookingsAction } from '@/actions/cashier-booking-actions';
import { VENUE_TZ_OFFSET_MINUTES } from '@/lib/dto/booking';
import { sweepExpiredBookingsToNoShow } from '@/lib/cashier/sweep-expired-bookings';
import { BookingsTabsClient } from './_components/bookings-tabs-client';

const DEFAULT_PAGE_SIZE = 10;

function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + VENUE_TZ_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

type Tab = 'online' | 'upcoming' | 'today';
const VALID_TABS: Tab[] = ['online', 'upcoming', 'today'];

async function fetchTabRows(tab: Tab) {
  // Sweep expired bookings (CONFIRMED|CHECKED_IN past endAt) into NO_SHOW
  // before reading any tab — the same render reads the updated rows, so the
  // cashier always sees correct status without an extra revalidatePath round
  // trip. Idempotent and safe to run on every render.
  await sweepExpiredBookingsToNoShow();

  // Online: all bookings where userId IS NOT NULL AND profile.group.slug = 'customers'
  // Upcoming: date >= today, status = CONFIRMED, startTime > now
  // Today: date = today, statuses CONFIRMED/CHECKED_IN/NO_SHOW
  const today = todayInVenueTz();

  if (tab === 'online') {
    // Online reservations: userId IS NOT NULL (customers only).
    // For MVP, show today's online bookings; the action can be extended later
    // to accept a date range or a dedicated "online" flag.
    const { items } = await getCashierBookingsAction({
      date: today,
      status: 'all',
      page: 1,
      pageSize: 200,
    });
    return items.filter((b) => b.customerEmail !== null);
  }

  if (tab === 'upcoming') {
    // Upcoming = all future bookings (date >= today, PHT) with status
    // CONFIRMED and a startAt > now. The DTO's open-ended range filter
    // (dateFrom: today) covers online reservations made for tomorrow or
    // later; the startAtFilter applied in the service drops past hours
    // within today.
    const { items } = await getCashierBookingsAction({
      date: today,
      dateFrom: today,
      status: 'upcoming',
      page: 1,
      pageSize: 200,
    });
    return items;
  }

  // today
  const { items } = await getCashierBookingsAction({
    date: today,
    status: 'all',
    page: 1,
    pageSize: 200,
  });
  return items;
}

interface PageProps {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    pageSize?: string;
  }>;
}

export default async function CashierBookingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawTab = params.tab ?? 'today';
  const tab: Tab = VALID_TABS.includes(rawTab as Tab)
    ? (rawTab as Tab)
    : 'today';

  // Same clamp formula as /admin/venues (admin/venues/page.tsx:32-36).
  // The outer Math.max makes DEFAULT_PAGE_SIZE a floor, so ?pageSize=5
  // clamps up to 10 — unreachable via the UI, kept for fidelity.
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );

  const allRows = await fetchTabRows(tab);

  // Pagination happens here, not in the query, because two of the three tabs
  // filter after the query returns: 'online' drops rows without a customer
  // email (fetchTabRows above), and 'upcoming' drops rows whose startAt has
  // passed (services/booking-service.ts:264-277). Slicing before those
  // filters would report a wrong total and render short pages.
  const total = allRows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // Clamp a stale or hand-typed ?page= down to the last real page so the
  // table never renders empty next to a live "next" button.
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = allRows.slice(start, start + pageSize);

  return (
    <BookingsTabsClient
      defaultTab={tab}
      rows={rows}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
    />
  );
}

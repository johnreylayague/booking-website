import { redirect } from 'next/navigation';
import {
  getCashierFilterFacets,
  getOutOfRangeUpcomingCount,
} from '@/services/booking-service';
import { validateCashierIsoDate as isISODate } from '@/services/cashier-filter-service';
import { BookingsTabsClient } from './_components/bookings-tabs-client';
import type { CashierFilterFacets } from '@/data/booking-dto';
import { defaultUpcomingTo, todayInVenueTz } from './_lib/date-range';
import {
  type Tab,
  VALID_TABS,
  type ChannelFilter,
  VALID_CHANNEL,
  parseCsvInts,
  parseStatuses,
} from './_lib/query-parsers';
import { fetchTabRows } from './_lib/tab-fetcher';

const DEFAULT_PAGE_SIZE = 10;

interface PageProps {
  searchParams: Promise<{
    tab?: string;
    page?: string;
    pageSize?: string;
    channel?: string;
    status?: string;
    court?: string;
    from?: string;
    to?: string;
  }>;
}

export default async function CashierBookingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawTab = params.tab ?? 'today';
  const tab: Tab = VALID_TABS.includes(rawTab as Tab)
    ? (rawTab as Tab)
    : 'today';

  // Same clamp formula as /admin/venues (admin/venues/page.tsx:32-36).
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );

  const channel: ChannelFilter | undefined = VALID_CHANNEL.includes(
    params.channel as ChannelFilter
  )
    ? (params.channel as ChannelFilter)
    : undefined;
  const statuses = parseStatuses(params.status);
  const courtIds = parseCsvInts(params.court);

  const facets = {
    channel,
    statuses: statuses.length > 0 ? statuses : undefined,
    courtIds,
  };

  // Upcoming-date range: defaults applied only when the active tab uses them.
  // Today's tab ignores from/to entirely so a stale URL value can't widen
  // what is meant to be a single-day view.
  const today = todayInVenueTz();
  const upcomingFrom = isISODate(params.from ?? '')
    ? (params.from as string)
    : today;
  const upcomingTo = isISODate(params.to ?? '')
    ? (params.to as string)
    : defaultUpcomingTo();

  // from > to is invalid (would silently return zero rows). Same
  // redirect-the-bad-input pattern as /cashier/revenue
  // (`app/(protected)/cashier/revenue/page.tsx:65-67`).
  if (upcomingFrom > upcomingTo) {
    redirect(
      `/cashier/bookings?tab=upcoming&from=${today}&to=${defaultUpcomingTo()}`
    );
  }

  const range = { dateFrom: upcomingFrom, dateTo: upcomingTo };
  const allRows = await fetchTabRows(tab, facets, range);

  // Pagination happens here, not in the query, because the 'upcoming' tab
  // still post-filters rows whose startAt has passed
  // (services/booking-service.ts:264-277). Slicing before those filters would
  // report a wrong total and render short pages.
  const total = allRows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = allRows.slice(start, start + pageSize);

  // Filter facets (count badges) — scope them to the active tab's date range so
  // badge counts stay meaningful after a cashier widens the upcoming window.
  const facetsResult =
    tab === 'upcoming'
      ? await getCashierFilterFacets({
          date: range.dateFrom,
          dateFrom: range.dateFrom,
          dateTo: range.dateTo,
          status: 'upcoming',
        })
      : await getCashierFilterFacets({
          date: today,
          status: 'all',
        });
  const filterFacets: CashierFilterFacets =
    facetsResult.type === 'success'
      ? facetsResult.data
      : {
          channel: { online: 0, walkin: 0 },
          status: {
            CONFIRMED: 0,
            CANCELLED: 0,
            COMPLETED: 0,
            REFUNDED: 0,
            CHECKED_IN: 0,
            NO_SHOW: 0,
          },
          courts: [],
        };

  // Out-of-range count — only meaningful for the Upcoming tab. Drives the
  // "N bookings just outside this range" banner so a cashier who just
  // created or received one doesn't think the system is hiding it.
  let outOfRangeCount = 0;
  if (tab === 'upcoming') {
    const res = await getOutOfRangeUpcomingCount({
      today,
      dateFrom: range.dateFrom,
      dateTo: range.dateTo,
    });
    outOfRangeCount = res.type === 'success' ? res.data : 0;
  }

  return (
    <BookingsTabsClient
      defaultTab={tab}
      from={upcomingFrom}
      to={upcomingTo}
      rows={rows}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
      activeFilters={{ channel, statuses, courtIds }}
      facets={filterFacets}
      outOfRangeCount={outOfRangeCount}
    />
  );
}

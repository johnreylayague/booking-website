import { redirect } from 'next/navigation';
import { getCashierBookingsPageData } from '@/services/booking-service';
import { isMatch } from 'date-fns';
import { BookingsTabsClient } from './_components/bookings-tabs-client';
import { defaultUpcomingTo } from './_lib/date-range';
import { todayYmdPht } from '@/utils/date-format';
import {
  type Tab,
  VALID_TABS,
  type ChannelFilter,
  VALID_CHANNEL,
  parseCsvInts,
  parseStatuses,
} from './_lib/query-parsers';
import { ActionResult } from '@/utils/action-result';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { CASHIER_LOGIN_HREF } from '@/constants/routes';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/constants/pagination';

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
    Math.min(
      MAX_PAGE_SIZE,
      parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10)
    )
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
  const today = todayYmdPht();
  const upcomingFrom = isMatch(params.from ?? '', 'yyyy-MM-dd')
    ? (params.from ?? '')
    : today;
  const upcomingTo = isMatch(params.to ?? '', 'yyyy-MM-dd')
    ? (params.to ?? '')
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

  const pageDataResult = await getCashierBookingsPageData({
    tab: tab === 'today' ? 'all' : 'upcoming',
    date: tab === 'upcoming' ? range.dateFrom : today,
    dateFrom: tab === 'upcoming' ? range.dateFrom : undefined,
    dateTo: tab === 'upcoming' ? range.dateTo : undefined,
    statuses: facets.statuses,
    channel: facets.channel,
    courtIds: facets.courtIds,
  });
  if (pageDataResult.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={CASHIER_LOGIN_HREF} />;
  }
  if (pageDataResult.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }
  if (pageDataResult.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={pageDataResult.message} />;
  }

  const {
    items: allRows,
    total,
    totalPages,
    facets: filterFacets,
    outOfRangeCount,
  } = pageDataResult.data;

  // Pagination happens here, not in the query, because the 'upcoming' tab
  // still post-filters rows whose startAt has passed
  // (services/booking-service.ts:264-277). Slicing before those filters would
  // report a wrong total and render short pages.
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = allRows.slice(start, start + pageSize);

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

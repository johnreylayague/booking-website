import { redirect } from 'next/navigation';
import {
  getCashierBookingsAction,
  getCashierFilterFacetsAction,
  getOutOfRangeUpcomingCountAction,
} from '@/actions/cashier-booking-actions';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { TIME_ZONE_OFFSET_MINUTES } from '@/constants/timezone';
import { sweepExpiredBookingsToNoShow } from '@/lib/cashier/sweep-expired-bookings';
import { addDays } from 'date-fns';
import { isISODate } from '@/lib/parse/cashier-filters';
import { BookingsTabsClient } from './_components/bookings-tabs-client';
import type {
  CashierFilterFacets,
} from '@/data/booking-dto';

const DEFAULT_PAGE_SIZE = 10;
// Default Upcoming range — next 30 days. Wider than the legacy 7-day window
// because Online customers routinely book 2-3 weeks out; a 7-day default
// hid freshly-created bookings behind the OutOfRangeBanner too often. The
// 30-day preset already exists in `upcoming-date-range.tsx`, so cashiers
// who want a narrower scope can pick "Next 7 days" from the picker.
const DEFAULT_UPCOMING_DAYS = 30;

function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + TIME_ZONE_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

function addDaysVenue(fromYmd: string, days: number): string {
  // Add days to a yyyy-MM-dd string using venue-TZ midnight so the resulting
  // yyyy-MM-dd doesn't drift across calendar boundaries under host TZ shifts.
  const [y, m, d] = fromYmd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return addDays(dt, days).toISOString().split('T')[0];
}

function defaultUpcomingTo(): string {
  return addDaysVenue(todayInVenueTz(), DEFAULT_UPCOMING_DAYS);
}

type Tab = 'upcoming' | 'today';
const VALID_TABS: Tab[] = ['upcoming', 'today'];

type ChannelFilter = 'online' | 'walkin';
const VALID_CHANNEL: ChannelFilter[] = ['online', 'walkin'];

const VALID_STATUSES: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.NO_SHOW,
  BookingStatus.CANCELLED,
  BookingStatus.REFUNDED,
  BookingStatus.COMPLETED,
];

function parseCsvInts(input: string | undefined): number[] {
  if (!input) return [];
  return input
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

function parseStatuses(input: string | undefined): BookingStatus[] {
  if (!input) return [];
  return input
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s): s is BookingStatus =>
      VALID_STATUSES.includes(s as BookingStatus)
    );
}

interface TabArgs {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: 'upcoming' | 'all';
}

async function fetchTabRows(
  tab: Tab,
  facets: {
    channel?: ChannelFilter;
    statuses?: BookingStatus[];
    courtIds?: number[];
  },
  range: { dateFrom: string; dateTo: string }
) {
  // Sweep expired bookings (CONFIRMED|CHECKED_IN past endAt) into NO_SHOW
  // before reading any tab — the same render reads the updated rows, so the
  // cashier always sees correct status without an extra revalidatePath round
  // trip. Idempotent and safe to run on every render.
  await sweepExpiredBookingsToNoShow();

  const args: TabArgs =
    tab === 'upcoming'
      ? {
          date: range.dateFrom,        // anchor date for single-day fallback in DTO
          dateFrom: range.dateFrom,    // inclusive lower bound
          dateTo: range.dateTo,        // inclusive upper bound (DTO appends +1 day internally)
          status: 'upcoming',
        }
      : { date: todayInVenueTz(), status: 'all' };

  const { items } = await getCashierBookingsAction({
    ...args,
    channel: facets.channel,
    statuses: facets.statuses,
    courtIds: facets.courtIds,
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

  const channel: ChannelFilter | undefined = VALID_CHANNEL.includes(params.channel as ChannelFilter)
    ? (params.channel as ChannelFilter)
    : undefined;
  const statuses = parseStatuses(params.status);
  const courtIds = parseCsvInts(params.court);

  const facets = { channel, statuses: statuses.length > 0 ? statuses : undefined, courtIds };

  // Upcoming-date range: defaults applied only when the active tab uses them.
  // Today's tab ignores from/to entirely so a stale URL value can't widen
  // what is meant to be a single-day view.
  const today = todayInVenueTz();
  const upcomingFrom = isISODate(params.from ?? '') ? (params.from as string) : today;
  const upcomingTo = isISODate(params.to ?? '') ? (params.to as string) : defaultUpcomingTo();

  // from > to is invalid (would silently return zero rows). Same
  // redirect-the-bad-input pattern as /cashier/revenue
  // (`app/(protected)/cashier/revenue/page.tsx:65-67`).
  if (upcomingFrom > upcomingTo) {
    redirect(`/cashier/bookings?tab=upcoming&from=${today}&to=${defaultUpcomingTo()}`);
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
  const filterFacets: CashierFilterFacets =
    tab === 'upcoming'
      ? await getCashierFilterFacetsAction({
          date: range.dateFrom,
          dateFrom: range.dateFrom,
          dateTo: range.dateTo,
          status: 'upcoming',
        })
      : await getCashierFilterFacetsAction({
          date: today,
          status: 'all',
        });

  // Out-of-range count — only meaningful for the Upcoming tab. Drives the
  // "N bookings just outside this range" banner so a cashier who just
  // created or received one doesn't think the system is hiding it.
  const outOfRangeCount =
    tab === 'upcoming'
      ? await getOutOfRangeUpcomingCountAction({
          today,
          dateFrom: range.dateFrom,
          dateTo: range.dateTo,
        })
      : 0;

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

import { redirect } from 'next/navigation';
import {
  getCashierBookingsAction,
  getCashierFilterFacetsAction,
} from '@/actions/cashier-booking-actions';
import { VENUE_TZ_OFFSET_MINUTES } from '@/lib/dto/booking';
import { sweepExpiredBookingsToNoShow } from '@/lib/cashier/sweep-expired-bookings';
import { BookingsTabsClient } from './_components/bookings-tabs-client';
import type {
  CashierFilterFacets,
} from '@/data/booking-dto';

const DEFAULT_PAGE_SIZE = 10;

function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + VENUE_TZ_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

type Tab = 'upcoming' | 'today';
const VALID_TABS: Tab[] = ['upcoming', 'today'];

type ChannelFilter = 'online' | 'walkin';
const VALID_CHANNEL: ChannelFilter[] = ['online', 'walkin'];

import { BookingStatus } from '@/prisma/generated/prisma/enums';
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
  status: 'upcoming' | 'all';
}

async function fetchTabRows(
  tab: Tab,
  facets: {
    channel?: ChannelFilter;
    statuses?: BookingStatus[];
    courtIds?: number[];
  }
) {
  // Sweep expired bookings (CONFIRMED|CHECKED_IN past endAt) into NO_SHOW
  // before reading any tab — the same render reads the updated rows, so the
  // cashier always sees correct status without an extra revalidatePath round
  // trip. Idempotent and safe to run on every render.
  await sweepExpiredBookingsToNoShow();

  // Upcoming: date >= today, status = CONFIRMED, startTime > now (post-filter)
  // Today:    date = today, statuses all
  const today = todayInVenueTz();

  const args: TabArgs =
    tab === 'upcoming'
      ? { date: today, dateFrom: today, status: 'upcoming' }
      : { date: today, status: 'all' };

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

  // Parse URL filter params. Empty / invalid values fall back to "no filter",
  // mirroring the existing tab invalidation pattern (VALID_TABS.includes).
  const channel: ChannelFilter | undefined = VALID_CHANNEL.includes(params.channel as ChannelFilter)
    ? (params.channel as ChannelFilter)
    : undefined;
  const statuses = parseStatuses(params.status);
  const courtIds = parseCsvInts(params.court);

  const facets = { channel, statuses: statuses.length > 0 ? statuses : undefined, courtIds };
  const allRows = await fetchTabRows(tab, facets);

  // Pagination happens here, not in the query, because the 'upcoming' tab
  // still post-filters rows whose startAt has passed
  // (services/booking-service.ts:264-277). Slicing before those filters would
  // report a wrong total and render short pages.
  const total = allRows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // Clamp a stale or hand-typed ?page= down to the last real page so the
  // table never renders empty next to a live "next" button.
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const rows = allRows.slice(start, start + pageSize);

  // Filter facets (count badges) — fetch for the BASE tab but independent
  // of the user's currently-selected filter, so the badges stay stable as
  // the cashier toggles them.
  const today = todayInVenueTz();
  const filterFacets: CashierFilterFacets =
    tab === 'upcoming'
      ? await getCashierFilterFacetsAction({
          date: today,
          dateFrom: today,
          status: 'upcoming',
        })
      : await getCashierFilterFacetsAction({
          date: today,
          status: 'all',
        });

  return (
    <BookingsTabsClient
      defaultTab={tab}
      rows={rows}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
      activeFilters={{ channel, statuses, courtIds }}
      facets={filterFacets}
    />
  );
}

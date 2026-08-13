import { redirect } from 'next/navigation';
import {
  getRevenueBookingsAction,
  getRevenueFilterFacetsAction,
  getRevenueTotalsAction,
} from '@/actions/revenue-actions';
import { RevenueClient } from './_components/revenue-client';
import { isISODate } from '@/lib/parse/cashier-filters';
import type { CashierFilterFacets } from '@/data/booking-dto';

const DEFAULT_PAGE_SIZE = 10;

// Default span: today minus 1 calendar month → today, in venue local time.
// `setMonth` naturally handles month-end overflow (Mar 31 → Feb 28/29).
function venueToday(): Date {
  // PHT (UTC+8) — see `lib/dto/booking.ts:VENUE_TZ_OFFSET_MINUTES`. The
  // server clock is UTC, so a PHT morning read would otherwise report
  // yesterday's date and pick up tomorrow morning rows.
  const shifted = new Date(
    Date.now() + (8 * 60 + 0) * 60 * 1000
  );
  // Drop to the PHT day boundary, then back out of TZ to read yyyy-MM-dd.
  const ymd = shifted.toISOString().split('T')[0];
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultTo(): string {
  const d = venueToday();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface PageProps {
  searchParams: Promise<{
    from?: string;
    to?: string;
    page?: string;
    pageSize?: string;
    channel?: string;
    status?: string;
    court?: string;
  }>;
}

export default async function CashierRevenuePage({ searchParams }: PageProps) {
  const params = await searchParams;
  const fromRaw = params.from;
  const toRaw = params.to;
  const from = fromRaw && isISODate(fromRaw) ? fromRaw : defaultFrom();
  const to = toRaw && isISODate(toRaw) ? toRaw : defaultTo();

  // from > to is invalid (would silently return empty results). Same
  // redirect-the-bad-input pattern as /cashier/dashboard
  // (`app/(protected)/cashier/dashboard/page.tsx:32-34`).
  if (from > to) {
    redirect(`/cashier/revenue?from=${defaultFrom()}&to=${defaultTo()}`);
  }

  // Same clamp formula as /cashier/bookings (cashier/bookings/page.tsx:115-119).
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(100, parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10))
  );

  // Use the shared parser so the page and the export route can never drift.
  const { parseCashierFilterParams } = await import('@/lib/revenue/params');
  const { channel, statuses, courtIds } = parseCashierFilterParams(params);

  // Fetch rows + facets + range totals in parallel. The revenue page is
  // server-paginated (unlike /cashier/bookings which slices after a single
  // query because of the post-filter 'upcoming' tab math) — so the action
  // owns the page bounds and we just use the row count it returns.
  const filterArgs = {
    from,
    to,
    channel: channel ?? undefined,
    statuses: statuses.length > 0 ? statuses : undefined,
    courtIds: courtIds.length > 0 ? courtIds : undefined,
  };
  const [{ items, total, totalPages }, filterFacets, rangeTotals] =
    await Promise.all([
      getRevenueBookingsAction({
        ...filterArgs,
        page,
        pageSize,
      }),
      getRevenueFilterFacetsAction({ from, to }),
      getRevenueTotalsAction(filterArgs),
    ]);

  const safePage = Math.min(page, totalPages);

  return (
    <RevenueClient
      from={from}
      to={to}
      rows={items}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
      activeFilters={{ channel, statuses, courtIds }}
      facets={filterFacets as CashierFilterFacets}
      rangeTotals={rangeTotals}
    />
  );
}

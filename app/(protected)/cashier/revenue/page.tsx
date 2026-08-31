import { redirect } from 'next/navigation';
import { getCashierRevenuePageData } from '@/services/cashier-revenue-service';
import { RevenueClient } from './_components/revenue-client';
import { isISODate } from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';
import { parseCashierFilterParams } from '@/app/(protected)/cashier/revenue/_lib/revenue-params';
import { ActionResult } from '@/utils/action-result';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { CASHIER_LOGIN_HREF } from '@/constants/routes';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/constants/pagination';
import { todayYmdPht, monthAgoYmdPht } from '@/utils/date-format';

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
  const from = fromRaw && isISODate(fromRaw) ? fromRaw : monthAgoYmdPht();
  const to = toRaw && isISODate(toRaw) ? toRaw : todayYmdPht();

  // from > to is invalid (would silently return empty results). Same
  // redirect-the-bad-input pattern as /cashier/dashboard
  // (`app/(protected)/cashier/dashboard/page.tsx:32-34`).
  if (from > to) {
    redirect(`/cashier/revenue?from=${monthAgoYmdPht()}&to=${todayYmdPht()}`);
  }

  // Same clamp formula as /cashier/bookings (cashier/bookings/page.tsx:115-119).
  const page = Math.max(1, parseInt(params.page ?? '1', 10));
  const pageSize = Math.max(
    DEFAULT_PAGE_SIZE,
    Math.min(
      MAX_PAGE_SIZE,
      parseInt(params.pageSize ?? String(DEFAULT_PAGE_SIZE), 10)
    )
  );

  // Use the shared parser so the page and the export route can never drift.
  const { channel, statuses, courtIds } = parseCashierFilterParams(params);

  // Fetch rows + facets + range totals in parallel via the consolidated
  // service. The revenue page is server-paginated (unlike /cashier/bookings
  // which slices after a single query because of the post-filter 'upcoming'
  // tab math) — so the service owns the page bounds and we just use the
  // row count it returns.
  const filterArgs = {
    from,
    to,
    channel: channel ?? undefined,
    statuses: statuses.length > 0 ? statuses : undefined,
    courtIds: courtIds.length > 0 ? courtIds : undefined,
  };
  const pageDataResult = await getCashierRevenuePageData({
    ...filterArgs,
    page,
    pageSize,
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
    items,
    total,
    totalPages,
    facets: filterFacets,
    rangeTotals,
  } = pageDataResult.data;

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
      facets={filterFacets}
      rangeTotals={rangeTotals}
    />
  );
}

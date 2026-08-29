import 'server-only';

import {
  findCashierBookingsForDate,
  countCashierBookingsForDate,
  countCashierFilterFacets,
} from '@/data/booking-dto';
import {
  aggregateRevenueTotals,
  type RevenueTotals,
} from '@/data/revenue-where';

/**
 * Re-export of `data/booking-dto.findCashierBookingsForDate` so the action
 * layer can fetch export-sized batches without reaching into `data/` directly.
 */
export { findCashierBookingsForDate } from '@/data/booking-dto';
export {} from '@/app/(protected)/cashier/revenue/_lib/revenue-export';
export type { RevenueTotals } from '@/data/revenue-where';
import type { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierFilterFacets } from '@/types/cashier';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

export interface RevenueBookingsArgs {
  from: string;
  to: string;
  channel?: 'online' | 'walkin';
  statuses?: BookingStatus[];
  courtIds?: number[];
  page: number;
  pageSize: number;
}

export interface RevenueBookingsResult {
  items: Awaited<ReturnType<typeof findCashierBookingsForDate>>;
  total: number;
  totalPages: number;
}

export async function getRevenueBookings(
  args: RevenueBookingsArgs
): Promise<RevenueBookingsResult> {
  try {
    const statuses = args.statuses ?? [];
    const [items, total] = await Promise.all([
      findCashierBookingsForDate({
        date: args.from,
        dateFrom: args.from,
        dateTo: args.to,
        statuses,
        channel: args.channel,
        courtIds: args.courtIds,
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
      }),
      countCashierBookingsForDate({
        date: args.from,
        dateFrom: args.from,
        dateTo: args.to,
        statuses,
        channel: args.channel,
        courtIds: args.courtIds,
      }),
    ]);
    return {
      items,
      total,
      totalPages: Math.max(1, Math.ceil(total / args.pageSize)),
    };
  } catch (error) {
    console.error('[revenue] getRevenueBookings failed:', error);
    return {
      items: [],
      total: 0,
      totalPages: 1,
    };
  }
}

export async function getRevenueFilterFacets(
  from: string,
  to: string
): Promise<CashierFilterFacets> {
  try {
    return await countCashierFilterFacets({
      date: from,
      dateFrom: from,
      dateTo: to,
      statuses: [],
    });
  } catch {
    return {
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
  }
}

export async function getRevenueTotals(args: {
  from: string;
  to: string;
  channel?: 'online' | 'walkin';
  statuses?: BookingStatus[];
  courtIds?: number[];
}): Promise<RevenueTotals> {
  try {
    return await aggregateRevenueTotals(args);
  } catch {
    return { subtotal: 0, convenienceFee: 0, total: 0, count: 0 };
  }
}

/**
 * Combined cashier revenue page data — runs the paginated bookings list,
 * the filter facets, and the range totals in parallel via Promise.all.
 *
 * Replaces the previous pattern of three separate calls from the page:
 *   getRevenueBookings()
 *   getRevenueFilterFacets()
 *   getRevenueTotals()
 *
 * Mirrors `getCashierBookingsPageData` (services/booking-service.ts:573-651):
 * gates on `PAGES_CASHIER_REVENUE` first, then merges the three results into
 * a single success payload. Each sub-call still swallows its own errors and
 * returns a safe default, so a single failing query degrades to zero rows
 * rather than failing the whole page.
 */
export interface CashierRevenuePageData {
  items: Awaited<ReturnType<typeof findCashierBookingsForDate>>;
  total: number;
  totalPages: number;
  facets: CashierFilterFacets;
  rangeTotals: RevenueTotals;
}

export type GetCashierRevenuePageDataResult =
  | SuccessResult<CashierRevenuePageData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getCashierRevenuePageData(params: {
  from: string;
  to: string;
  channel?: 'online' | 'walkin';
  statuses?: BookingStatus[];
  courtIds?: number[];
  page: number;
  pageSize: number;
}): Promise<GetCashierRevenuePageDataResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_CASHIER_REVENUE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const [bookings, facets, rangeTotals] = await Promise.all([
      getRevenueBookings({
        from: params.from,
        to: params.to,
        channel: params.channel,
        statuses: params.statuses,
        courtIds: params.courtIds,
        page: params.page,
        pageSize: params.pageSize,
      }),
      getRevenueFilterFacets(params.from, params.to),
      getRevenueTotals({
        from: params.from,
        to: params.to,
        channel: params.channel,
        statuses: params.statuses,
        courtIds: params.courtIds,
      }),
    ]);

    return {
      type: ActionResult.SUCCESS,
      data: {
        items: bookings.items,
        total: bookings.total,
        totalPages: bookings.totalPages,
        facets,
        rangeTotals,
      },
      message: 'Cashier revenue page data loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

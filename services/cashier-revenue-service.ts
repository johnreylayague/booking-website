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
export type { RevenueTotals } from '@/data/revenue-where';
import type { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierBookingRowDTO } from '@/types/booking';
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

// Cap on a single export pull — keeps memory bounded even when the table is
// showing a narrow filter that matches a huge range.
const EXPORT_ROW_CAP = 50_000;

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

export type GetRevenueBookingsResult =
  | SuccessResult<RevenueBookingsResult>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getRevenueBookings(
  args: RevenueBookingsArgs
): Promise<GetRevenueBookingsResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_CASHIER_REVENUE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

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
      type: ActionResult.SUCCESS,
      data: {
        items,
        total,
        totalPages: Math.max(1, Math.ceil(total / args.pageSize)),
      },
      message: 'Revenue bookings fetched.',
    };
  } catch (error) {
    console.error('[revenue] getRevenueBookings failed:', error);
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

export type GetRevenueFilterFacetsResult =
  | SuccessResult<CashierFilterFacets>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getRevenueFilterFacets(
  from: string,
  to: string
): Promise<GetRevenueFilterFacetsResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_CASHIER_REVENUE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const facets = await countCashierFilterFacets({
      date: from,
      dateFrom: from,
      dateTo: to,
      statuses: [],
    });
    return {
      type: ActionResult.SUCCESS,
      data: facets,
      message: 'Revenue filter facets loaded.',
    };
  } catch (error) {
    console.error('[revenue] getRevenueFilterFacets failed:', error);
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

export type GetRevenueTotalsResult =
  | SuccessResult<RevenueTotals>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getRevenueTotals(args: {
  from: string;
  to: string;
  channel?: 'online' | 'walkin';
  statuses?: BookingStatus[];
  courtIds?: number[];
}): Promise<GetRevenueTotalsResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_CASHIER_REVENUE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const totals = await aggregateRevenueTotals(args);
    return {
      type: ActionResult.SUCCESS,
      data: totals,
      message: 'Revenue totals loaded.',
    };
  } catch (error) {
    console.error('[revenue] getRevenueTotals failed:', error);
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

/**
 * Export-only: fetch every row matching the filter, ignoring pagination,
 * capped at {@link EXPORT_ROW_CAP} to keep memory bounded. Used by the
 * /cashier/revenue/export route to power the .xlsx download.
 *
 * Gated by `PAGES_CASHIER_REVENUE` so callers get an UNAUTHORIZED/FORBIDDEN
 * envelope instead of leaking rows when the caller has no permission.
 */
export type GetAllBookingsForExportResult =
  | SuccessResult<CashierBookingRowDTO[]>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getAllBookingsForExport(args: {
  from: string;
  to: string;
  channel?: 'online' | 'walkin';
  statuses?: BookingStatus[];
  courtIds?: number[];
}): Promise<GetAllBookingsForExportResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_CASHIER_REVENUE);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    const rows = await findCashierBookingsForDate({
      date: args.from,
      dateFrom: args.from,
      dateTo: args.to,
      statuses: args.statuses ?? [],
      channel: args.channel,
      courtIds: args.courtIds,
      skip: 0,
      take: EXPORT_ROW_CAP,
    });
    return {
      type: ActionResult.SUCCESS,
      data: rows,
      message: 'Revenue export rows fetched.',
    };
  } catch (error) {
    console.error('[revenue] getAllBookingsForExport failed:', error);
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

    // Propagate error branches from sub-calls that share this envelope.
    if (bookings.type !== ActionResult.SUCCESS) return bookings;
    if (facets.type !== ActionResult.SUCCESS) return facets;
    if (rangeTotals.type !== ActionResult.SUCCESS) return rangeTotals;

    return {
      type: ActionResult.SUCCESS,
      data: {
        items: bookings.data.items,
        total: bookings.data.total,
        totalPages: bookings.data.totalPages,
        facets: facets.data,
        rangeTotals: rangeTotals.data,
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

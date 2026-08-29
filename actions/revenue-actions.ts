'use server';
// NOTE: explicit divergence from function-author §4 — no requireAuth() because the
// cashier page is public by spec. UNAUTHORIZED / FORBIDDEN branches are not returned
// by any cashier action. Client handlers simplify to SUCCESS / VALIDATION / CONFLICT / UNEXPECTED.

import {
  findCashierBookingsForDate,
  getRevenueBookings,
  getRevenueFilterFacets,
  getRevenueTotals,
  type RevenueTotals,
} from '@/services/cashier-revenue-service';
import type { CashierFilterFacets } from '@/services/booking-service';
import type { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierBookingRowDTO } from '@/types/booking';
import { ActionResult } from '@/utils/action-result';

export type RevenueChannelFilter = 'online' | 'walkin';

export interface GetRevenueBookingsArgs {
  /** Inclusive lower bound of the date range, yyyy-MM-dd (venue TZ). */
  from: string;
  /** Inclusive upper bound of the date range, yyyy-MM-dd (venue TZ). */
  to: string;
  channel?: RevenueChannelFilter;
  statuses?: BookingStatus[];
  courtIds?: number[];
  page: number;
  pageSize: number;
}

export interface GetRevenueBookingsResult {
  items: CashierBookingRowDTO[];
  total: number;
  totalPages: number;
}

export async function getRevenueBookingsAction(
  args: GetRevenueBookingsArgs
): Promise<GetRevenueBookingsResult> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  const result = await getRevenueBookings(args);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch revenue bookings:', result.message);
  return { items: [], total: 0, totalPages: 0 };
}

/**
 * Export-only: fetch all rows matching the same filter as the table,
 * ignoring pagination. Used by the /cashier/revenue/export route to
 * power the .xlsx download. Capped at 50k to keep memory bounded;
 * if a real-world need for >50k row exports arises, swap to a streaming
 * workbook writer.
 */
const EXPORT_ROW_CAP = 50_000;

export async function findAllBookingsForExport(
  args: Pick<
    GetRevenueBookingsArgs,
    'from' | 'to' | 'channel' | 'statuses' | 'courtIds'
  >
): Promise<CashierBookingRowDTO[]> {
  try {
    return await findCashierBookingsForDate({
      date: args.from,
      dateFrom: args.from,
      dateTo: args.to,
      statuses: args.statuses ?? [],
      channel: args.channel,
      courtIds: args.courtIds,
      skip: 0,
      take: EXPORT_ROW_CAP,
    });
  } catch (error) {
    console.error('Failed to fetch export bookings:', error);
    return [];
  }
}

export async function getRevenueFilterFacetsAction(args: {
  from: string;
  to: string;
}): Promise<CashierFilterFacets> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  const result = await getRevenueFilterFacets(args.from, args.to);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch revenue filter facets:', result.message);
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

/**
 * Aggregate totals across all bookings matching the same filter as the
 * table — used by both the page hero ("Collected ₱X across N bookings in
 * range") and the Excel export's footer row. Decimals → numbers so the
 * client doesn't need to handle Prisma's `Decimal` type.
 */

export async function getRevenueTotalsAction(
  args: Pick<
    GetRevenueBookingsArgs,
    'from' | 'to' | 'channel' | 'statuses' | 'courtIds'
  >
): Promise<RevenueTotals> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  const result = await getRevenueTotals(args);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch revenue totals:', result.message);
  return { subtotal: 0, convenienceFee: 0, total: 0, count: 0 };
}

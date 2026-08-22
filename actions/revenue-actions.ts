'use server';
// Mirrors the structure of actions/cashier-booking-actions.ts — no
// requireAuth() because the shared (protected)/cashier/layout.tsx already
// gates the route. Permission for this page is `cashier.access`
// (set in prisma/seed.ts → /cashier/revenue row), enforced by
// `requirePageAccess` in the protected layout.

import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { prisma } from '@/lib/prisma';
import {
  countCashierBookingsForDate,
  countCashierFilterFacets,
  findCashierBookingsForDate,
} from '@/data/booking-dto';
import type { CashierBookingRowDTO } from '@/types/booking';
import type { CashierFilterFacets } from '@/data/booking-dto';
import { buildRevenueWhere } from '@/data/revenue-where';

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
  const statuses = args.statuses ?? [];
  try {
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
    console.error('Failed to fetch revenue bookings:', error);
    return { items: [], total: 0, totalPages: 1 };
  }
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
  const statuses = args.statuses ?? [];
  try {
    return await findCashierBookingsForDate({
      date: args.from,
      dateFrom: args.from,
      dateTo: args.to,
      statuses,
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
  try {
    return await countCashierFilterFacets({
      date: args.from,
      dateFrom: args.from,
      dateTo: args.to,
      // Facets ignore the user's status/channel/court filters by design
      // (see `data/booking-dto.ts:countCashierFilterFacets` doc) — so the
      // base date range is the only scope the badge counts reflect.
      statuses: [],
    });
  } catch (error) {
    console.error('Failed to fetch revenue filter facets:', error);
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

/**
 * Aggregate totals across all bookings matching the same filter as the
 * table — used by both the page hero ("Collected ₱X across N bookings in
 * range") and the Excel export's footer row. Decimals → numbers so the
 * client doesn't need to handle Prisma's `Decimal` type.
 */
export interface RevenueTotals {
  subtotal: number;
  convenienceFee: number;
  total: number;
  count: number;
}

export async function getRevenueTotalsAction(
  args: Pick<
    GetRevenueBookingsArgs,
    'from' | 'to' | 'channel' | 'statuses' | 'courtIds'
  >
): Promise<RevenueTotals> {
  try {
    const where = buildRevenueWhere(args);
    const [sum, count] = await Promise.all([
      prisma.booking.aggregate({
        where,
        _sum: { subtotal: true, convenienceFee: true, total: true },
      }),
      prisma.booking.count({ where }),
    ]);
    return {
      subtotal: Number(sum._sum.subtotal ?? 0),
      convenienceFee: Number(sum._sum.convenienceFee ?? 0),
      total: Number(sum._sum.total ?? 0),
      count,
    };
  } catch (error) {
    console.error('Failed to fetch revenue totals:', error);
    return { subtotal: 0, convenienceFee: 0, total: 0, count: 0 };
  }
}

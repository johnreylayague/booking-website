import 'server-only';

import { prisma } from '@/lib/prisma';
import {
  findCashierBookingsForDate,
  countCashierBookingsForDate,
  countCashierFilterFacets,
} from '@/data/booking-dto';
import { buildRevenueWhere } from '@/data/revenue-where';
import {
  buildRevenueWorkbook,
  revenueExportFilename,
} from '@/data/revenue-export';

/**
 * Re-export of `data/booking-dto.findCashierBookingsForDate` so the action
 * layer can fetch export-sized batches without reaching into `data/` directly.
 */
export {
  findCashierBookingsForDate,
  type RevenueTotals,
  buildRevenueWorkbook,
  revenueExportFilename,
};
import type { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierFilterFacets, RevenueTotals } from '@/data/dto-types';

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
  } catch {
    return { subtotal: 0, convenienceFee: 0, total: 0, count: 0 };
  }
}

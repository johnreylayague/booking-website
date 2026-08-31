'server-only';

import { endOfDay } from 'date-fns';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/prisma/generated/prisma/client';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import { phtMidnight, formatYmdPht } from '@/utils/date-format';

// ─────────────────────────────────────────────────────────────────────────────
// Result types
// ─────────────────────────────────────────────────────────────────────────────

export interface RevenueSummary {
  total: number;
  online: number;
  walkin: number;
  count: number;
}

export interface OnlineVsWalkinRow {
  channel: 'online' | 'walkin';
  count: number;
  revenue: number;
}

export interface PaymentMethodRow {
  method: PaymentMethod;
  count: number;
  revenue: number;
}

export interface CourtUtilizationRow {
  courtId: number;
  courtName: string;
  venue: string;
  bookedHours: number;
  totalHours: number;
  utilizationPct: number;
}

export interface DailySalesRow {
  date: string; // yyyy-MM-dd
  revenue: number;
  count: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Booking statuses that count toward revenue.
 *
 * NO_SHOW is included because — even though the customer didn't show up —
 * a no-show slot can still carry a captured `total` (online pre-paid
 * bookings, or venues that charge a no-show fee). Excluding it would
 * under-report revenue whenever an online customer pays then no-shows.
 *
 * CANCELLED and REFUNDED stay excluded: the money left (or was returned
 * to) the customer, so it doesn't belong on a "Collected" tile.
 */
const REVENUE_STATUSES: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.NO_SHOW,
  BookingStatus.COMPLETED,
];

/** Build the date-range where clause used by all report queries. */
function dateRangeWhere(from: string, to: string): Prisma.BookingWhereInput {
  const fromDate = phtMidnight(from);
  const toDate = endOfDay(phtMidnight(to));
  return { date: { gte: fromDate, lte: toDate } };
}

// ─────────────────────────────────────────────────────────────────────────────
// Aggregations
// ─────────────────────────────────────────────────────────────────────────────

/** Total revenue split by channel (online vs walk-in). */
export async function aggregateRevenueByRange(
  from: string,
  to: string
): Promise<RevenueSummary> {
  const where = {
    ...dateRangeWhere(from, to),
    status: { in: REVENUE_STATUSES },
  };

  const [all, online, walkin] = await Promise.all([
    prisma.booking.aggregate({
      where,
      _sum: { total: true },
      _count: true,
    }),
    prisma.booking.aggregate({
      where: {
        ...where,
        profile: { userId: { not: null }, group: { slug: 'customers' } },
      },
      _sum: { total: true },
      _count: true,
    }),
    prisma.booking.aggregate({
      where: {
        ...where,
        profile: { userId: null, group: { slug: 'walkins' } },
      },
      _sum: { total: true },
      _count: true,
    }),
  ]);

  return {
    total: Number(all._sum.total ?? 0),
    online: Number(online._sum.total ?? 0),
    walkin: Number(walkin._sum.total ?? 0),
    count: all._count ?? 0,
  };
}

/** Count + revenue grouped by online vs walk-in channel. */
export async function aggregateOnlineVsWalkin(
  from: string,
  to: string
): Promise<OnlineVsWalkinRow[]> {
  const where = {
    ...dateRangeWhere(from, to),
    status: { in: REVENUE_STATUSES },
  };

  const [online, walkin] = await Promise.all([
    prisma.booking.aggregate({
      where: {
        ...where,
        profile: { userId: { not: null }, group: { slug: 'customers' } },
      },
      _sum: { total: true },
      _count: true,
    }),
    prisma.booking.aggregate({
      where: {
        ...where,
        profile: { userId: null, group: { slug: 'walkins' } },
      },
      _sum: { total: true },
      _count: true,
    }),
  ]);

  return [
    {
      channel: 'online',
      count: online._count ?? 0,
      revenue: Number(online._sum?.total ?? 0),
    },
    {
      channel: 'walkin',
      count: walkin._count ?? 0,
      revenue: Number(walkin._sum?.total ?? 0),
    },
  ];
}

/** Revenue + count grouped by payment method. */
export async function aggregateRevenueByPaymentMethod(
  from: string,
  to: string
): Promise<PaymentMethodRow[]> {
  const where = {
    ...dateRangeWhere(from, to),
    status: { in: REVENUE_STATUSES },
    paymentMethod: { not: null },
  };

  const rows = await prisma.booking.groupBy({
    by: ['paymentMethod'],
    where,
    _sum: { total: true },
    _count: true,
  });

  return rows.map((r) => ({
    method: r.paymentMethod as PaymentMethod,
    count: r._count ?? 0,
    revenue: Number(r._sum.total ?? 0),
  }));
}

/**
 * Court utilization: booked hours / (total operating hours) per court.
 * "total hours" is estimated as count of calendar days × 8h (PHT 8am–4pm baseline).
 * In a later iteration this could read actual OperatingHours rows per court.
 */
export async function aggregateCourtUtilization(
  from: string,
  to: string
): Promise<CourtUtilizationRow[]> {
  const fromDate = phtMidnight(from);
  const toDate = endOfDay(phtMidnight(to));
  const totalDays = Math.max(
    1,
    Math.round(
      (toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)
    ) + 1
  );
  const totalHours = totalDays * 8; // baseline 8h/day

  const rows = await prisma.booking.findMany({
    where: {
      date: { gte: phtMidnight(from), lte: endOfDay(phtMidnight(to)) },
      status: { in: REVENUE_STATUSES },
    },
    select: {
      courtId: true,
      court: { select: { id: true, name: true, location: true } },
      duration: true,
    },
  });

  // Sum duration per court
  const courtMap = new Map<
    number,
    { name: string; venue: string; bookedHours: number }
  >();
  for (const b of rows) {
    const existing = courtMap.get(b.courtId);
    if (existing) {
      existing.bookedHours += b.duration;
    } else {
      courtMap.set(b.courtId, {
        name: b.court.name,
        venue: b.court.location ?? '',
        bookedHours: b.duration,
      });
    }
  }

  return Array.from(courtMap.entries()).map(([courtId, data]) => ({
    courtId,
    courtName: data.name,
    venue: data.venue,
    bookedHours: data.bookedHours,
    totalHours,
    utilizationPct: Math.round((data.bookedHours / totalHours) * 100),
  }));
}

/** Daily revenue + count for the date range. */
export async function aggregateDailySales(
  from: string,
  to: string
): Promise<DailySalesRow[]> {
  const where = {
    ...dateRangeWhere(from, to),
    status: { in: REVENUE_STATUSES },
  };

  const rows = await prisma.booking.groupBy({
    by: ['date'],
    where,
    _sum: { total: true },
    _count: true,
    orderBy: { date: 'asc' },
  });

  return rows.map((r) => ({
    date: formatYmdPht(r.date),
    revenue: Number(r._sum.total ?? 0),
    count: r._count ?? 0,
  }));
}

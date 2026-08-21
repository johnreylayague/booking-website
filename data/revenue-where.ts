import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

/**
 * Base where-clause shared by `getRevenueBookingsAction` (used by the page)
 * and the Excel export route. Single definition avoids drift between the
 * visible totals and the exported workbook.
 *
 * The customer-channel filter uses the SAME definition as the rest of the
 * cashier-bookings flows — see `data/booking-dto.ts:findCashierBookingsForDate`.
 */
export interface BuildRevenueWhereArgs {
  from: string;
  to: string;
  channel?: 'online' | 'walkin';
  statuses?: BookingStatus[];
  courtIds?: number[];
}

export interface RevenueWhereInput {
  date: { gte: Date; lt?: Date };
  status?: { in: BookingStatus[] };
  profile?:
    | { userId: { not: null }; group: { slug: 'customers' } }
    | { userId: null; group: { slug: 'walkins' } };
  courtId?: { in: number[] };
}

export function buildRevenueWhere(args: BuildRevenueWhereArgs): RevenueWhereInput {
  const fromDate = new Date(`${args.from}T00:00:00.000Z`);
  const toExclusive = new Date(
    new Date(`${args.to}T00:00:00.000Z`).getTime() + 24 * 60 * 60 * 1000
  );
  const where: RevenueWhereInput = { date: { gte: fromDate, lt: toExclusive } };
  if (args.statuses && args.statuses.length > 0) {
    where.status = { in: args.statuses };
  }
  if (args.channel === 'online') {
    where.profile = { userId: { not: null }, group: { slug: 'customers' } };
  } else if (args.channel === 'walkin') {
    where.profile = { userId: null, group: { slug: 'walkins' } };
  }
  if (args.courtIds && args.courtIds.length > 0) {
    where.courtId = { in: args.courtIds };
  }
  return where;
}

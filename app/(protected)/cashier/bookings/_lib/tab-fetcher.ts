import { getCashierBookingsAction } from '@/actions/cashier-booking-actions';
import { sweepExpiredBookingsToNoShow } from '@/services/cashier-sweep-service';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { Tab, ChannelFilter } from './query-parsers';
import { todayInVenueTz } from './date-range';

export interface TabArgs {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: 'upcoming' | 'all';
}

export async function fetchTabRows(
  tab: Tab,
  facets: {
    channel?: ChannelFilter;
    statuses?: BookingStatus[];
    courtIds?: number[];
  },
  range: { dateFrom: string; dateTo: string }
) {
  await sweepExpiredBookingsToNoShow();

  const args: TabArgs =
    tab === 'upcoming'
      ? {
          date: range.dateFrom,
          dateFrom: range.dateFrom,
          dateTo: range.dateTo,
          status: 'upcoming',
        }
      : { date: todayInVenueTz(), status: 'all' };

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

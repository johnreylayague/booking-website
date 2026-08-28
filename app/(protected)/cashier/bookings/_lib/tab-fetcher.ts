import { sweepExpiredBookingsToNoShow } from '@/services/cashier-sweep-service';
import { getCashierBookingsPage } from '@/services/booking-service';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { Tab, ChannelFilter } from './query-parsers';
import { todayYmdPht } from '@/utils/date-format';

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
      : { date: todayYmdPht(), status: 'all' };

  const result = await getCashierBookingsPage({
    ...args,
    channel: facets.channel,
    statuses: facets.statuses,
    courtIds: facets.courtIds,
    page: 1,
    pageSize: 200,
  });
  if (result.type !== 'success') {
    return [];
  }
  return result.data.items;
}

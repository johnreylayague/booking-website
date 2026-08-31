import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierRowStatus } from '@/types/booking';
import { nowPht } from '@/utils/date-format';

/**
 * Translates the UI status filter (which can be the derived 'upcoming'
 * or any BookingStatus) into the `statuses` array the DTO expects,
 * plus an optional `startAt > now` filter for the 'upcoming' case.
 */
export function translateCashierStatusFilter(
  status: CashierRowStatus | 'all'
): {
  statuses: BookingStatus[];
  startAtFilter: Date | null;
} {
  if (status === 'all') {
    return { statuses: [], startAtFilter: null };
  }
  if (status === 'upcoming') {
    return { statuses: [BookingStatus.CONFIRMED], startAtFilter: nowPht() };
  }
  return { statuses: [status as BookingStatus], startAtFilter: null };
}

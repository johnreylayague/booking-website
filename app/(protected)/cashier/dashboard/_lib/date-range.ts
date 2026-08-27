import { format, subMonths } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { todayYmdPht } from '@/utils/date-format';

// Default span: today minus 1 calendar month → today, in PHT.
// subMonths handles month-end overflow (Mar 31 → Feb 28/29).
export function defaultFrom(): string {
  return format(subMonths(TZDate.tz(TIME_ZONE), 1), 'yyyy-MM-dd');
}

export function defaultTo(): string {
  return todayYmdPht();
}

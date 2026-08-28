import { addDays, format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { todayYmdPht } from '@/utils/date-format';

export const DEFAULT_UPCOMING_DAYS = 30;

export function addDaysToYmd(fromYmd: string, days: number): string {
  // Parse yyyy-MM-dd as a midnight datetime in venue TZ, add days, format back.
  return format(
    addDays(new TZDate(`${fromYmd}T00:00:00`, TIME_ZONE), days),
    'yyyy-MM-dd'
  );
}

export function defaultUpcomingTo(): string {
  return addDaysToYmd(todayYmdPht(), DEFAULT_UPCOMING_DAYS);
}

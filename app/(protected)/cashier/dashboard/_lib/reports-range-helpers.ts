import { TZDate } from '@date-fns/tz';
import { todayYmdPht } from '@/utils/date-format';

/**
 * PHT midnight on the current PHT day. Matches the server's
 * `todayYmdPht()` so client and server agree on what "today" is.
 */
export function startOfToday(): Date {
  return new TZDate(`${todayYmdPht()}T00:00:00`, 'Asia/Manila');
}

/**
 * `days` calendar days before PHT today. Mutates a TZ-anchored Date so
 * DST-like boundary cases (rare in PHT) still land on PHT midnight.
 */
export function daysAgo(days: number): Date {
  const d = startOfToday();
  d.setDate(d.getDate() - days);
  return d;
}

// Default span: today minus 1 calendar month → today, in venue local time.
// `setMonth` naturally handles month-end overflow (Mar 31 → Feb 28/29).
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

export function venueToday(): Date {
  // Returns "now" as a TZDate in PHT. Its getTime() is UTC milliseconds,
  // so Date arithmetic (setMonth etc.) on the result works correctly.
  return TZDate.tz(TIME_ZONE);
}

export function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function defaultTo(): string {
  const d = venueToday();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

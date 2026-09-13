/**
 * User-facing date, time, and money formatting.
 *
 * Every formatter here pins BOTH locale and timezone. Passing `undefined`
 * as a locale (or omitting `timeZone`) makes output depend on the host,
 * which differs between the Node server and the operator's browser and
 * causes React hydration mismatches.
 *
 * The venue operates in Asia/Manila, so that is the timezone the cashier
 * sees — never the terminal's own.
 */

import { TZDate } from '@date-fns/tz';
import { format, parseISO, subMonths } from 'date-fns';
import { TIME_ZONE, LOCALE } from '@/constants/timezone';

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const pesoFormatter2 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const pesoFormatter0 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** "Fri, Aug 14, 2026" — venue date, identical on server and client. */
export function formatPhtDate(date: Date): string {
  return dateFormatter.format(date);
}

/** "09:41" — venue wall-clock time, 24-hour. */
export function formatPhtTime(date: Date): string {
  return timeFormatter.format(date);
}

/**
 * "₱1,234.50" — Philippine peso using `Intl.NumberFormat({ style: "currency" })`.
 * Accepts `number` (typical DTO) or Prisma `Decimal` (auto-converted via the
 * structural `.toNumber()` shape — no Prisma runtime import needed).
 * Pass `decimals: 0` for whole-peso display (chart heroes, scoreboard totals).
 */
export function formatPeso(
  amount: number | { toNumber: () => number },
  decimals = 2
): string {
  const value = typeof amount === 'number' ? amount : amount.toNumber();
  return (decimals === 0 ? pesoFormatter0 : pesoFormatter2).format(value);
}

/** Today as yyyy-MM-dd in PHT. */
export function todayYmdPht(): string {
  return format(TZDate.tz(TIME_ZONE), 'yyyy-MM-dd');
}

/** Today minus 1 calendar month as yyyy-MM-dd in PHT. `subMonths` handles month-end overflow (Mar 31 → Feb 28/29). */
export function monthAgoYmdPht(): string {
  return format(subMonths(TZDate.tz(TIME_ZONE), 1), 'yyyy-MM-dd');
}

/** Format an arbitrary Date as yyyy-MM-dd in PHT. */
export function formatYmdPht(d: Date): string {
  return format(new TZDate(d.getTime(), TIME_ZONE), 'yyyy-MM-dd');
}

/** PHT midnight on the given yyyy-MM-dd. */
export function phtMidnight(ymd: string): Date {
  return new TZDate(`${ymd}T00:00:00`, TIME_ZONE);
}
/** Current time as HH:mm:ss in PHT. */
export function nowHmsPht(): string {
  return format(TZDate.tz(TIME_ZONE), 'HH:mm:ss');
}

/** "Aug 29" — PHT-anchored month/day label from a yyyy-MM-dd string. */
export function formatPhtMonthDay(ymd: string): string {
  return format(new TZDate(ymd, TIME_ZONE), 'MMM d');
}

/**
 * Period labels for range headers: `{first, last}` where `first` is always
 * "MMM d" and `last` appends the year when the range crosses a year boundary
 * (e.g. "Dec 28 → Jan 4, 2026").
 */
export function formatPhtMonthDayOrMonthYear(
  fromYmd: string,
  toYmd: string
): { first: string; last: string } {
  const sameYear =
    new TZDate(fromYmd, TIME_ZONE).getFullYear() ===
    new TZDate(toYmd, TIME_ZONE).getFullYear();
  return {
    first: formatPhtMonthDay(fromYmd),
    last: format(
      new TZDate(toYmd, TIME_ZONE),
      sameYear ? 'MMM d' : 'MMM d, yyyy'
    ),
  };
}

/** Current instant in PHT (Asia/Manila). Use for all "now" comparisons. */
export function nowPht(): Date {
  return TZDate.tz(TIME_ZONE);
}

/**
 * Returns true when timeA (Date whose UTC fields encode a PHT hour) is
 * strictly before timeB ("HH:mm:ss" PHT string). Both sides anchored to
 * a fixed day for pure time-of-day compare.
 */
export function isPhtTimeBefore(timeA: Date, timeB: string): boolean {
  const aHms = format(new TZDate(timeA.getTime(), TIME_ZONE), 'HH:mm:ss');
  const baseDay = '1970-01-01T';
  return (
    parseISO(`${baseDay}${aHms}`).getTime() <
    parseISO(`${baseDay}${timeB}`).getTime()
  );
}

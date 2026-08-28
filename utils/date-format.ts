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
import { format, parseISO } from 'date-fns';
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

const pesoFormatter = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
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
 * "1,234.50" — digits only. Callers render the ₱ sign themselves so the
 * symbol stays literal in JSX and searchable in the codebase.
 */
export function formatPeso(amount: number): string {
  return pesoFormatter.format(amount);
}

/** Today as yyyy-MM-dd in PHT. */
export function todayYmdPht(): string {
  return format(TZDate.tz(TIME_ZONE), 'yyyy-MM-dd');
}

/** Format an arbitrary Date as yyyy-MM-dd in PHT. */
export function formatYmdPht(d: Date): string {
  return format(new TZDate(d.getTime(), TIME_ZONE), 'yyyy-MM-dd');
}

/** PHT midnight on the given yyyy-MM-dd. */
export function phtMidnight(ymd: string): Date {
  return new TZDate(`${ymd}T00:00:00`, TIME_ZONE);
}

/**
 * UTC-midnight Date for the given PHT `yyyy-MM-dd`. Matches the storage
 * convention of `@db.Date` columns in this app, which Prisma represents as
 * a `Date` whose UTC fields read `00:00:00.000Z` so the literal PHT calendar
 * day lands in the DATE column. Use this for Prisma `date` comparisons and
 * inserts — never `phtMidnight`, which would shift the stored day by one
 * under non-UTC server timezones.
 */
export function phtDayAsUtcMidnight(ymd: string): Date {
  return new Date(`${ymd}T00:00:00.000Z`);
}

/**
 * Exclusive end-of-day: UTC midnight of the PHT day AFTER `ymd`. Useful as
 * the `lt` bound for an inclusive `[from, to]` Prisma range.
 */
export function phtDayEndExclusive(ymd: string): Date {
  return new Date(phtDayAsUtcMidnight(ymd).getTime() + 24 * 60 * 60 * 1000);
}

/** Current time as HH:mm:ss in PHT. */
export function nowHmsPht(): string {
  return format(TZDate.tz(TIME_ZONE), 'HH:mm:ss');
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

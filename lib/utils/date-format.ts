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

export const VENUE_TIME_ZONE = 'Asia/Manila';
export const VENUE_LOCALE = 'en-PH';

const dateFormatter = new Intl.DateTimeFormat(VENUE_LOCALE, {
  timeZone: VENUE_TIME_ZONE,
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(VENUE_LOCALE, {
  timeZone: VENUE_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const pesoFormatter = new Intl.NumberFormat(VENUE_LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "Fri, Aug 14, 2026" — venue date, identical on server and client. */
export function formatVenueDate(date: Date): string {
  return dateFormatter.format(date);
}

/** "09:41" — venue wall-clock time, 24-hour. */
export function formatVenueTime(date: Date): string {
  return timeFormatter.format(date);
}

/**
 * "1,234.50" — digits only. Callers render the ₱ sign themselves so the
 * symbol stays literal in JSX and searchable in the codebase.
 */
export function formatPeso(amount: number): string {
  return pesoFormatter.format(amount);
}

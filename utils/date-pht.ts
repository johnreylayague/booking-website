/**
 * PHT date/time helpers — pure utilities, safe in both client and server.
 *
 * Centralized home for Asia/Manila date formatting so consumers don't reach
 * across `lib/operating-hours.ts` or `data/dto-helpers.ts` for these.
 */

import { TIME_ZONE, DATE_FORMAT_LOCALE } from '@/constants/timezone';

/** Format a Date as "yyyy-MM-dd" in Asia/Manila (PHT). */
export function getYmdPht(d: Date = new Date()): string {
  return d.toLocaleDateString(DATE_FORMAT_LOCALE, { timeZone: TIME_ZONE });
}

/**
 * Format a Prisma `@db.Time` Date as "HH:mm".
 *
 * Prisma maps `@db.Time(0)` to a Date whose UTC fields carry the PHT hour
 * verbatim (e.g. PHT 07:00 → Date('1970-01-01T07:00:00.000Z')).
 * Do NOT add +8 — getUTCHours() already returns the correct PHT hour.
 */
export function formatTimeOfDay(time: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(time.getUTCHours())}:${pad(time.getUTCMinutes())}`;
}
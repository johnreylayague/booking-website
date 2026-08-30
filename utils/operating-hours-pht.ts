import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { nowPht } from '@/utils/date-format';
import type { OperatingHoursWindow } from '@/data/availability-dto';

export type { OperatingHoursWindow } from '@/data/availability-dto';

// PHT-aware helpers (safe in client and server).

// Reads the PHT hour from a `Date` that was returned by Prisma from a
// `@db.Time` column. Prisma maps `@db.Time(0)` to a Date whose UTC fields
// carry the PHT hour verbatim (e.g. PHT 22:00 → Date('1970-01-01T22:00:00.000Z')).
// Do NOT add +8 — the hour is already in PHT.
export function getHourPhtFromTime(d: Date): number {
  return d.getUTCHours();
}

// Returns the current real-world hour in PHT (Asia/Manila). Use this for
// "now" calculations (past hours, current time comparisons).
//
// `nowPht()` returns a TZDate for the *current instant*, so its UTC fields
// hold true UTC — at 14:00 PHT `getUTCHours()` is 6, not 14. TZDate overrides
// only the local getters to render the target zone, so `getHours()` is the
// PHT wall-clock hour. This is the opposite convention from
// `getHourPhtFromTime` above, which reads Prisma `@db.Time` values whose UTC
// fields really do carry the PHT hour.
export function getCurrentPhtHour(): number {
  return nowPht().getHours();
}

// Returns the day-of-week (0 = Sunday … 6 = Saturday) for the PHT calendar
// day of `d`. Anchors the input in Asia/Manila via TZDate so the result
// matches the venue's wall-clock, regardless of the host timezone.
export function getDayOfWeekPht(d: Date = nowPht()): number {
  return new TZDate(d.getTime(), TIME_ZONE).getUTCDay();
}

export function parsePhtTimeOfDay(timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, h, m));
}

export function isWithinOperatingHours(
  oh: OperatingHoursWindow,
  startHour: number,
  endHour: number
): boolean {
  if (oh.closed) return false;
  const allowed = new Set(oh.availableHours);
  for (let h = startHour; h < endHour; h++) {
    if (!allowed.has(h)) return false;
  }
  return true;
}

export function isPastHour(hour: number, nowPhtHour: number): boolean {
  return hour < nowPhtHour;
}

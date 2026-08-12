import type { OperatingHoursWindow } from '@/lib/operating-hours-server';

export type { OperatingHoursWindow } from '@/lib/operating-hours-server';

// PHT-aware helpers (safe in client and server).

// Reads the PHT hour from a `Date` that was returned by Prisma from a
// `@db.Time` column. Prisma maps `@db.Time(0)` to a Date whose UTC fields
// carry the PHT hour verbatim (e.g. PHT 22:00 → Date('1970-01-01T22:00:00.000Z')).
// Do NOT add +8 — the hour is already in PHT.
export function getHourPhtFromTime(d: Date): number {
  return d.getUTCHours();
}

// Returns the current real-world hour in PHT (Asia/Manila). Use this for
// "now" calculations (past hours, current time comparisons). The host may
// be in any timezone, so we read UTC and shift +8.
export function getCurrentPhtHour(): number {
  return (new Date().getUTCHours() + 8) % 24;
}

export function getDayOfWeekPht(d: Date = new Date()): number {
  return new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Manila' })).getDay();
}

export function getYmdPht(d: Date = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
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

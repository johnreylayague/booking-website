import type { OperatingHoursWindow } from '@/lib/operating-hours-server';

export type { OperatingHoursWindow } from '@/lib/operating-hours-server';

// PHT-aware helpers (safe in client and server)
export function getHourPht(d: Date = new Date()): number {
  return (d.getUTCHours() + 8) % 24;
}

export function getDayOfWeekPht(d: Date = new Date()): number {
  return new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Manila' })).getDay();
}

export function getYmdPht(d: Date = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
}

export function parsePhtTimeOfDay(timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, h - 8, m));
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

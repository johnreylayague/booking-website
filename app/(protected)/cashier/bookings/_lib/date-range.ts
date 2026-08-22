import { addDays } from 'date-fns';
import { TIME_ZONE_OFFSET_MINUTES } from '@/constants/timezone';

export const DEFAULT_UPCOMING_DAYS = 30;

export function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + TIME_ZONE_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

export function addDaysVenue(fromYmd: string, days: number): string {
  const [y, m, d] = fromYmd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return addDays(dt, days).toISOString().split('T')[0];
}

export function defaultUpcomingTo(): string {
  return addDaysVenue(todayInVenueTz(), DEFAULT_UPCOMING_DAYS);
}

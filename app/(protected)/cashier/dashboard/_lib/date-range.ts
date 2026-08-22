import { TIME_ZONE_OFFSET_MINUTES } from '@/constants/timezone';

// Venue-local "today" — the server runs in UTC but the venue is PHT (UTC+8),
// so without shifting we'd report yesterday's date during PHT morning hours.
export function venueToday(): Date {
  return new Date(Date.now() + TIME_ZONE_OFFSET_MINUTES * 60 * 1000);
}

// Default span: today minus 1 calendar month → today, in venue local time.
// Uses setMonth so month-end overflow is handled by Date (Mar 31 → Feb 28/29).
export function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().split('T')[0];
}

export function defaultTo(): string {
  return venueToday().toISOString().split('T')[0];
}

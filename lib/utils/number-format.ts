/**
 * Two-digit zero-padded integer formatter for clock-style displays
 * (HH:MM, "03:00"). For currency / decimal formatting use Intl.NumberFormat
 * instead — see lib/utils/date-pht.ts for time-of-day helpers.
 */
export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

// Default span: today minus 1 calendar month → today, in venue local time.
// `setMonth` naturally handles month-end overflow (Mar 31 → Feb 28/29).
export function venueToday(): Date {
  // PHT (UTC+8) — see `@/constants/timezone`. The
  // server clock is UTC, so a PHT morning read would otherwise report
  // yesterday's date and pick up tomorrow morning rows.
  const shifted = new Date(Date.now() + (8 * 60 + 0) * 60 * 1000);
  // Drop to the PHT day boundary, then back out of TZ to read yyyy-MM-dd.
  const ymd = shifted.toISOString().split('T')[0];
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function defaultTo(): string {
  const d = venueToday();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

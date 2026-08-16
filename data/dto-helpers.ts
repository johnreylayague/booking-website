/**
 * Reusable DTO helpers: formatters, mappers, and pattern matchers.
 *
 * Domain-agnostic. Imported by `data/*-dto.ts` files. Companion to
 * `data/dto-types.ts` (the internal Prisma row types these functions take).
 *
 * Permission-check primitives live in `lib/utils/permissions.ts`.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Date / time formatters
// ─────────────────────────────────────────────────────────────────────────────

export function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeOfDay(time: Date): string {
  // Prisma maps @db.Time to a Date whose UTC fields carry the PHT hour
  // verbatim (e.g. PHT 07:00 → Date('1970-01-01T07:00:00.000Z')).
  // Do NOT add +8 — getUTCHours() already returns the correct PHT hour.
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(time.getUTCHours())}:${pad(time.getUTCMinutes())}`;
}

export function formatTime(time: Date): string {
  // Prisma maps @db.Time to a Date whose UTC fields carry the PHT hour
  // verbatim. Do NOT add +8 — getUTCHours() already returns the PHT hour.
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(time.getUTCHours())}:${pad(time.getUTCMinutes())}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// String parsers
// ─────────────────────────────────────────────────────────────────────────────

/** Parse a "yyyy-MM-dd" string into a local Date. */
export function parseLocalDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(
    `${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  );
}

/** Parse an "HH:mm" string into a UTC Date. */
export function parseTimeOfDay(timeStr: string): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}


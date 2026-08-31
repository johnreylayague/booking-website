// yyyy-MM-dd → local Date (avoids the UTC shift of `new Date('2026-08-14')`).
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

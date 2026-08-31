import { BookingStatus } from '@/prisma/generated/prisma/enums';

export function countBadge(count: number): string {
  if (count >= 100) return '99+';
  return String(count);
}

// Only CHECKED_IN rows are "actively consuming time". CONFIRMED rows have
// not yet arrived (countdown is meaningless), and any past-endAt row will
// get auto-swept to NO_SHOW on the next server render anyway.
export function isActivePlayStatus(status: BookingStatus): boolean {
  return status === BookingStatus.CHECKED_IN;
}

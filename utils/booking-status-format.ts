import { BookingStatus } from '@/prisma/generated/prisma/enums';

const LABELS: Record<BookingStatus, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.COMPLETED]: 'Completed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.CHECKED_IN]: 'Checked-in',
  [BookingStatus.NO_SHOW]: 'No-show',
  [BookingStatus.REFUNDED]: 'Refunded',
};

/**
 * User-facing label for a `BookingStatus` enum value. Renders the canonical
 * storage form (e.g. `NO_SHOW`) as a readable string ("No-show").
 *
 * The `REFUNDED` entry is defensive — it never reaches the customer flow
 * (cashier/admin only), but keeping a label means a future status added to
 * the enum surfaces as a fall-through rather than an "unknown" string.
 */
export function formatBookingStatus(status: BookingStatus): string {
  return LABELS[status];
}

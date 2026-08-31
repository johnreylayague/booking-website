import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { BOOKING_STATUS_LABELS } from '@/constants/booking';

/**
 * User-facing label for a `BookingStatus` enum value. Renders the canonical
 * storage form (e.g. `NO_SHOW`) as a readable string ("No-show").
 *
 * The label map lives in `constants/booking.ts` so every consumer reads from
 * the same source — adding or renaming a label is a one-line change there,
 * not a hunt across the components that render the badge.
 */
export function formatBookingStatus(status: BookingStatus): string {
  return BOOKING_STATUS_LABELS[status];
}

// Day-of-week labels for operating-hours display
import { BookingStatus } from '@/prisma/generated/prisma/enums';

export const DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

// Booking fee structure (5%)
export const CONVENIENCE_FEE_RATE = 0.05;

/**
 * Display labels for booking statuses. Keys mirror the Prisma enum verbatim
 * so a future status surfaces as a typed compile error here, not a silent
 * fall-through at render time. `REFUNDED` is defensive — the customer flow
 * never produces it (cashier/admin only) — but keeping the full map means a
 * later status added to the enum won't break the contract.
 */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  [BookingStatus.CONFIRMED]: 'Confirmed',
  [BookingStatus.COMPLETED]: 'Completed',
  [BookingStatus.CANCELLED]: 'Cancelled',
  [BookingStatus.CHECKED_IN]: 'Checked-in',
  [BookingStatus.NO_SHOW]: 'No-show',
  [BookingStatus.REFUNDED]: 'Refunded',
};

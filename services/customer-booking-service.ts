import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { QueryError } from '@/lib/errors';
import { getCustomerBookings } from '@/services/booking-service';
import type { CustomerBookingDTO } from '@/data/dto-types';

export interface CustomerBookingsPageData {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
}

/**
 * Customer bookings page — orchestrates the three booking tabs (upcoming,
 * past, cancelled) and the review-eligibility set for the past tab.
 *
 * All filter/sort logic lives here so the page component is a thin async
 * server component that only renders JSX.
 */
export async function getCustomerBookingsPageData(): Promise<CustomerBookingsPageData> {
  let allBookings: CustomerBookingDTO[];
  try {
    allBookings = await getCustomerBookings();
  } catch (error) {
    throw new QueryError(
      `getCustomerBookingsPageData: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const upcoming = allBookings.filter(
    (b) => b.status === BookingStatus.CONFIRMED
  );
  const past = allBookings.filter((b) => b.status === BookingStatus.COMPLETED);
  const cancelled = allBookings.filter(
    (b) => b.status === BookingStatus.CANCELLED || b.status === BookingStatus.REFUNDED
  );

  return { upcoming, past, cancelled };
}

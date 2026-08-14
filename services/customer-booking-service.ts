import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { QueryError } from '@/lib/errors';
import { getCustomerBookings } from '@/services/booking-service';
import { findUserReviewedCourtIds } from '@/data/review-dto';
import type { CustomerBookingDTO } from '@/data/dto-types';

export interface CustomerBookingsPageData {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
  reviewedSet: Set<number>;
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

  const courtDbIds = [...new Set(allBookings.map((b) => b.courtDbId))];
  let reviewedSet = new Set<number>();
  try {
    reviewedSet = await findUserReviewedCourtIds('', courtDbIds);
  } catch (error) {
    // Non-fatal: reviewedSet stays empty, review CTAs simply won't appear.
    console.warn(
      `findUserReviewedCourtIds failed (non-fatal): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return { upcoming, past, cancelled, reviewedSet };
}

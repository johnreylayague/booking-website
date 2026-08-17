import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { ActionResult } from '@/lib/utils/action-result';
import { getCustomerBookings } from '@/services/booking-service';
import type { CustomerBookingDTO } from '@/data/booking-dto';
import type { RequirePermissionResult } from '@/services/permission-service';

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
export async function getCustomerBookingsPageData(): Promise<CustomerBookingsPageData | RequirePermissionResult> {
  const result = await getCustomerBookings();
  if (!('type' in result) || result.type !== ActionResult.SUCCESS) {
    return result as RequirePermissionResult;
  }
  const allBookings = result as unknown as CustomerBookingDTO[];

  const upcoming = allBookings.filter(
    (b) => b.status === BookingStatus.CONFIRMED
  );
  const past = allBookings.filter((b) => b.status === BookingStatus.COMPLETED);
  const cancelled = allBookings.filter(
    (b) => b.status === BookingStatus.CANCELLED || b.status === BookingStatus.REFUNDED
  );

  return { upcoming, past, cancelled };
}

import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { ActionResult, type ServiceResult } from '@/lib/utils/action-result';
import { getSessionUserDTO } from '@/data/auth';
import { findCustomerBookings, type CustomerBookingDTO } from '@/data/booking-dto';

export interface CustomerBookingsPageData {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
}

export async function getCustomerBookingsPageData(): Promise<ServiceResult<CustomerBookingsPageData>> {
  try {
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in to view your bookings.',
      };
    }

    const [upcoming, past, cancelled] = await Promise.all([
      findCustomerBookings(userResult.id, [BookingStatus.CONFIRMED]),
      findCustomerBookings(userResult.id, [BookingStatus.COMPLETED]),
      findCustomerBookings(userResult.id, [BookingStatus.CANCELLED, BookingStatus.REFUNDED]),
    ]);

    return {
      type: ActionResult.SUCCESS,
      data: { upcoming, past, cancelled },
      message: 'Bookings loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}

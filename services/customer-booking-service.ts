import 'server-only';
import { ActionResult } from '@/utils/action-result';
import type {
  SuccessResult,
  UnexpectedResult,
  ForbiddenResult,
} from '@/utils/action-result';
import { getSessionUserDTO } from '@/data/auth';
import {
  findCustomerBookings,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
  type CustomerBookingsByGroupDTO,
} from '@/data/booking-dto';

export type CustomerBookingsPageData = CustomerBookingsByGroupDTO;

export type GetCustomerBookingsPageResult =
  SuccessResult<CustomerBookingsPageData> | ForbiddenResult | UnexpectedResult;

export async function getCustomerBookingsPageData(): Promise<GetCustomerBookingsPageResult> {
  try {
    const user = await getSessionUserDTO();
    if (!user) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'You must be signed in to view your bookings.',
      };
    }

    const expired = await findExpiredConfirmedBookingsByUserId(user.id);
    // if (expired.length > 0) {
    //   await markBookingsNoShowByIds(expired.map((b) => b.id));
    // }

    const grouped = await findCustomerBookings(user.id);

    return {
      type: ActionResult.SUCCESS,
      data: grouped,
      message: 'Bookings loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

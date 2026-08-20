import 'server-only';
import { ActionResult } from '@/lib/utils/action-result';
import type { SuccessResult, UnexpectedResult } from '@/lib/utils/action-result';
import { requireAuth } from '@/actions/auth-actions';
import {
  findCustomerBookings,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
  type CustomerBookingsByGroupDTO,
} from '@/data/booking-dto';

export type CustomerBookingsPageData = CustomerBookingsByGroupDTO;

export type GetCustomerBookingsPageResult =
  | SuccessResult<CustomerBookingsPageData>
  | UnexpectedResult;

export async function getCustomerBookingsPageData(): Promise<GetCustomerBookingsPageResult> {
  try {
    const user = await requireAuth();

    const expired = await findExpiredConfirmedBookingsByUserId(user.id);
    if (expired.length > 0) {
      await markBookingsNoShowByIds(expired.map((b) => b.id));
    }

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
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}

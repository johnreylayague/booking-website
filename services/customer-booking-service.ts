import 'server-only';
import { ActionResult, type ServiceResult } from '@/lib/utils/action-result';
import { getSessionUserDTO } from '@/data/auth';
import {
  findCustomerBookingsGrouped,
  type CustomerBookingsByGroupDTO,
} from '@/data/booking-dto';

export type CustomerBookingsPageData = CustomerBookingsByGroupDTO;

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

    const grouped = await findCustomerBookingsGrouped(userResult.id);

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

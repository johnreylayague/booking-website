import 'server-only';
import { ActionResult } from '@/utils/action-result';
import type {
  SuccessResult,
  UnexpectedResult,
  ForbiddenResult,
  UnauthorizedResult,
} from '@/utils/action-result';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  findCustomerBookings,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
  type CustomerBookingsByGroupDTO,
} from '@/data/booking-dto';

export type CustomerBookingsPageData = CustomerBookingsByGroupDTO;

export type GetCustomerBookingsPageResult =
  | SuccessResult<CustomerBookingsPageData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getCustomerBookingsPageData(): Promise<GetCustomerBookingsPageResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return perm;
  const user = perm.data;

  try {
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
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

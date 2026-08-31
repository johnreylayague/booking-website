// services/customer-dashboard-service.ts
import 'server-only';
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
} from '@/data/booking-dto';
import type { NextBookingData } from '@/types/booking';
import { ActionResult } from '@/utils/action-result';
import type {
  SuccessResult,
  UnauthorizedResult,
  ForbiddenResult,
  UnexpectedResult,
} from '@/utils/action-result';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

export type GetCustomerDashboardResult =
  | SuccessResult<NextBookingData>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/**
 * Customer dashboard — composes next booking, pending review count, and
 * first-pending-court for the review CTA.
 *
 * All dashboard computation lives here so the page is a thin async server
 * component that only renders JSX.
 */
export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (perm.type !== ActionResult.SUCCESS) return perm;
  const user = perm.data;

  try {
    const expired = await findExpiredConfirmedBookingsByUserId(user.id);
    if (expired.length > 0) {
      await markBookingsNoShowByIds(expired.map((b) => b.id));
    }

    const [nextBooking, pendingReviewCourts] = await Promise.all([
      findCustomerNextBooking(user.id),
      findCustomerPendingReviewCourts(user.id, TZDate.tz(TIME_ZONE)),
    ]);

    const pendingReviewCount = pendingReviewCourts.length;
    const firstCourt = pendingReviewCourts[0] ?? null;

    const firstName = user.name.split(' ')[0] ?? 'there';
    const userFullName = user.name;

    return {
      type: ActionResult.SUCCESS,
      data: {
        nextBooking,
        pendingReviewCount,
        firstCourt,
        firstName,
        userFullName,
      },
      message: 'Dashboard loaded.',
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

// services/customer-dashboard-service.ts
import 'server-only';
import { getSessionUserDTO } from '@/data/auth';
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
  findExpiredConfirmedBookingsByUserId,
  markBookingsNoShowByIds,
} from '@/data/booking-dto';
import type { NextBookingData } from '@/lib/dto/booking';
import { ActionResult } from '@/lib/utils/action-result';
import type {
  SuccessResult,
  UnauthorizedResult,
  UnexpectedResult,
} from '@/lib/utils/action-result';

export type GetCustomerDashboardResult =
  | SuccessResult<NextBookingData>
  | UnauthorizedResult
  | UnexpectedResult;

/**
 * Customer dashboard — composes next booking, pending review count, and
 * first-pending-court for the review CTA.
 *
 * All dashboard computation lives here so the page is a thin async server
 * component that only renders JSX.
 */
export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult> {
  try {
    const userResult = await getSessionUserDTO();
    if (!userResult) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in to view your dashboard.',
      };
    }
    
    // Auto-flip: clear any past-dated CONFIRMED bookings so the next
    // booking card never shows an expired booking.
    const expired = await findExpiredConfirmedBookingsByUserId(userResult.id);

    // THIS IS NOT DONE YET CALL OUT YET
    // if (expired.length > 0) {
    //   await markBookingsNoShowByIds(expired.map((b) => b.id));
    // }

    const [nextBooking, pendingReviewCourts] = await Promise.all([
      findCustomerNextBooking(userResult.id),
      findCustomerPendingReviewCourts(userResult.id, new Date()),
    ]);

    const pendingReviewCount = pendingReviewCourts.length;
    const firstCourt = pendingReviewCourts[0] ?? null;

    const firstName = userResult?.name?.split(' ')[0] ?? 'there';
    const userFullName = userResult?.name ?? null;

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

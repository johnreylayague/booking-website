// services/customer-dashboard-service.ts
import 'server-only';
import { requireAuth } from '@/actions/auth-actions';
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
} from '@/data/booking-dto';
import type { NextBookingData } from '@/lib/dto/booking';
import { ActionResult } from '@/lib/utils/action-result';
import type { ServiceResult } from '@/lib/utils/action-result';

export type GetCustomerDashboardResult = ServiceResult<NextBookingData>;

/**
 * Customer dashboard — composes next booking, pending review count, and
 * first-pending-court for the review CTA.
 *
 * All dashboard computation lives here so the page is a thin async server
 * component that only renders JSX.
 */
export async function getCustomerDashboardData(): Promise<GetCustomerDashboardResult> {
  try {
    const user = await requireAuth();

    // All filtering, sorting, and distinct-by logic lives in the data
    // layer. The service just composes two queries and unpacks the result
    // into the dashboard shape.
    const [nextBooking, pendingReviewCourts] = await Promise.all([
      findCustomerNextBooking(user.id),
      findCustomerPendingReviewCourts(user.id, new Date()),
    ]);

    const pendingReviewCount = pendingReviewCourts.length;
    const firstCourt = pendingReviewCourts[0] ?? null;

    const firstName = user.name.split(' ')[0] ?? 'there';
    const userFullName = user.name ?? null;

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

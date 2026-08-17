// services/customer-dashboard-service.ts
import 'server-only';
import { getSessionUserDTO } from '@/data/auth';
import {
  findCustomerNextBooking,
  findCustomerPendingReviewCourts,
} from '@/data/booking-dto';
import type { CustomerBookingDTO } from '@/data/dto-types';

export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: { courtDbId: number; courtName: string } | null;
  firstName: string;
  userFullName: string | null;
}

export type GetCustomerDashboardResult =
  | { type: 'success';  data: NextBookingData; message: 'Dashboard loaded.' }
  | { type: 'unauthorized'; data: null; message: string }
  | { type: 'unexpected';  data: null; message: string };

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
      return { type: 'unauthorized', data: null, message: 'Please log in to view your dashboard.' };
    }

    // All filtering, sorting, and distinct-by logic lives in the data
    // layer. The service just composes two queries and unpacks the result
    // into the dashboard shape.
    const [nextBooking, pendingReviewCourts] = await Promise.all([
      findCustomerNextBooking(userResult.id),
      findCustomerPendingReviewCourts(userResult.id, new Date()),
    ]);

    const pendingReviewCount = pendingReviewCourts.length;
    const firstCourt = pendingReviewCourts[0] ?? null;

    const firstName = userResult?.name?.split(' ')[0] ?? 'there';
    const userFullName = userResult?.name ?? null;

    return {
      type: 'success',
      data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName },
      message: 'Dashboard loaded.',
    };
  } catch (error) {
    return {
      type: 'unexpected',
      data: null,
      message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }
}

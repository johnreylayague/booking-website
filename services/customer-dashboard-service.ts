// services/customer-dashboard-service.ts
import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { findCustomerBookings } from '@/data/booking-dto';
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

    const bookingsResult = await findCustomerBookings(userResult.id);
    const user: SessionUserDTO | null = userResult;
    const allBookings: CustomerBookingDTO[] = bookingsResult as unknown as CustomerBookingDTO[];

    // Next booking — soonest CONFIRMED booking (date ASC, startTime ASC tiebreak).
    const nextBooking = [...allBookings]
      .filter((b) => b.status === BookingStatus.CONFIRMED)
      .sort((a, b) => {
        if (a.date === b.date) return a.startTime.localeCompare(b.startTime);
        return a.date.localeCompare(b.date);
      })[0] ?? null;

    // Pending reviews — distinct courts with a completed booking that ended
    // before now. With multi-reviews allowed, every such court counts.
    const now = new Date();

    const pendingReviewCourts = new Map<number, { courtDbId: number; courtName: string }>();
    for (const b of allBookings) {
      if (b.status !== BookingStatus.COMPLETED) continue;
      const endAt = new Date(b.date + 'T' + b.endTime);
      if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
      if (!pendingReviewCourts.has(b.courtDbId)) {
        pendingReviewCourts.set(b.courtDbId, { courtDbId: b.courtDbId, courtName: b.courtName });
      }
    }
    const pendingReviewCount = pendingReviewCourts.size;

    const pendingReviewsList = allBookings.filter(
      (b) => b.status === BookingStatus.COMPLETED && pendingReviewCourts.has(b.courtDbId)
    );
    const firstPendingReview = [...pendingReviewsList].sort((a, b) => a.date.localeCompare(b.date))[0];
    const firstCourt = firstPendingReview ? { courtDbId: firstPendingReview.courtDbId, courtName: firstPendingReview.courtName } : null;

    const firstName = user?.name?.split(' ')[0] ?? 'there';

    return {
      type: 'success',
      data: { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null },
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

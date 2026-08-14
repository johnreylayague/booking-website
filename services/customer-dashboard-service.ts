import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { QueryError } from '@/lib/errors';
import { getSessionUserDTO } from '@/data/auth';
import { getCustomerBookings } from '@/services/booking-service';
import { findUserReviewedCourtIds } from '@/data/review-dto';
import type { CustomerBookingDTO } from '@/data/dto-types';

export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: { courtDbId: number; courtName: string } | null;
  firstName: string;
  userFullName: string | null;
}

/**
 * Customer dashboard — composes next booking, pending review count, and
 * first-pending-court for the review CTA.
 *
 * All dashboard computation lives here so the page is a thin async server
 * component that only renders JSX.
 */
export async function getCustomerDashboardData(): Promise<NextBookingData> {
  let user: Awaited<ReturnType<typeof getSessionUserDTO>>;
  let allBookings: CustomerBookingDTO[];

  try {
    [user, allBookings] = await Promise.all([
      getSessionUserDTO(),
      getCustomerBookings(),
    ]);
  } catch (error) {
    throw new QueryError(
      'getCustomerDashboardData: ' + (error instanceof Error ? error.message : String(error))
    );
  }

  // Next booking — soonest CONFIRMED booking (date ASC, startTime ASC tiebreak).
  const nextBooking = [...allBookings]
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .sort((a, b) => {
      if (a.date === b.date) return a.startTime.localeCompare(b.startTime);
      return a.date.localeCompare(b.date);
    })[0] ?? null;

  // Pending reviews — distinct courts with a completed booking that ended
  // before now and have no review yet.
  const now = new Date();
  const courtDbIds = [...new Set(allBookings.map((b) => b.courtDbId))];
  let reviewedSet: Set<number>;
  try {
    reviewedSet = await findUserReviewedCourtIds(user?.id ?? '', courtDbIds);
  } catch (error) {
    console.warn('findUserReviewedCourtIds failed (non-fatal): ' + (error instanceof Error ? error.message : String(error)));
    reviewedSet = new Set();
  }

  const pendingReviewCourts = new Map<number, { courtDbId: number; courtName: string }>();
  for (const b of allBookings) {
    if (b.status !== BookingStatus.COMPLETED) continue;
    const endAt = new Date(b.date + 'T' + b.endTime);
    if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
    if (reviewedSet.has(b.courtDbId)) continue;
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

  return { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null };
}
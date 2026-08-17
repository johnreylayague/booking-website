import 'server-only';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { getSessionUserDTO, type SessionUserDTO } from '@/data/auth';
import { ActionResult } from '@/lib/utils/action-result';
import { findCustomerBookings } from '@/data/booking-dto';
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
 * Lives in the data layer because it is a thin composition of other
 * data-layer functions (getSessionUserDTO + findCustomerBookings).
 * No auth orchestration is needed here — the calling page is in a
 * protected route.
 */
export async function getCustomerDashboardData(): Promise<NextBookingData | { type: string; message: string }> {
  const userResult = await getSessionUserDTO();
  if (!userResult) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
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

  return { nextBooking, pendingReviewCount, firstCourt, firstName, userFullName: user?.name ?? null };
}

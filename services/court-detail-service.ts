import 'server-only';
import type { Court } from '@/lib/types';
import type { Review } from '@/lib/types';
import { getCourtById } from '@/lib/queries/court';
import { getSessionUserDTO } from '@/data/auth';
import {
  getReviewsDTO,
  findUserPastBookingsForCourt,
} from '@/data/review-dto';
import { ActionResult } from '@/lib/utils/action-result';
import type { ServiceResult } from '@/lib/utils/action-result';

type CourtWithDbId = Court & { courtDbId: number };

export interface CourtDetailPageData {
  court: CourtWithDbId;
  isEligible: boolean;
  reviews: Review[];
}

/**
 * Fetch all data for the public court detail page.
 * Orchestrates court lookup, user eligibility, and reviews.
 * Returns ServiceResult so the page can unwrap inline with type guards.
 */
export type GetCourtDetailPageResult = ServiceResult<CourtDetailPageData>;

export async function getCourtDetailPageData(
  uuid: string
): Promise<GetCourtDetailPageResult> {
  let court: CourtWithDbId;
  let isEligible = false;
  let reviews: Review[] = [];

  try {
    court = await getCourtById(uuid) as CourtWithDbId;
    if (!court) {
      return {
        type: ActionResult.NO_MATCHING_PAGE,
        data: null as unknown as CourtDetailPageData,
        message: `Court not found: ${uuid}`,
      };
    }
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error ? error.message : 'An unexpected error occurred.',
    };
  }

  const user = await getSessionUserDTO();
  if (user) {
    try {
      const pastBookings = await findUserPastBookingsForCourt(
        court.courtDbId,
        user.id,
        new Date()
      );
      isEligible = pastBookings.length > 0;
    } catch {
      // Past-bookings check failure is non-fatal — user simply can't review
      isEligible = false;
    }
  }

  try {
    const rawReviews = await getReviewsDTO(court.courtDbId);
    reviews = rawReviews.map((r) => ({ ...r, comment: r.comment ?? '' }));
  } catch {
    // Reviews failure is non-fatal — show page without reviews
    reviews = [];
  }

  return {
    type: ActionResult.SUCCESS,
    data: { court, isEligible, reviews },
    message: 'Court loaded.',
  };
}

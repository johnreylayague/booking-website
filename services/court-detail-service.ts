import 'server-only';
import type { CourtDTO } from '@/data/court-dto';
import type { ReviewDTO } from '@/data/review-dto';
import { getCourtById } from '@/data/court-dto';
import { getSessionUserDTO } from '@/data/auth';
import { getReviewsDTO, findUserPastBookingsForCourt } from '@/data/review-dto';
import { ActionResult } from '@/lib/utils/action-result';
import type {
  SuccessResult,
  NotFoundResult,
  UnexpectedResult,
} from '@/lib/utils/action-result';

type CourtWithDbId = CourtDTO & { courtDbId: number };

export interface CourtDetailPageData {
  court: CourtWithDbId;
  isEligible: boolean;
  reviews: ReviewDTO[];
}

/**
 * Fetch all data for the public court detail page.
 * Orchestrates court lookup, user eligibility, and reviews.
 * Returns a narrow union so the page can unwrap inline with type guards.
 */
export type GetCourtDetailPageResult =
  | SuccessResult<CourtDetailPageData>
  | NotFoundResult
  | UnexpectedResult;

export async function getCourtDetailPageData(
  uuid: string
): Promise<GetCourtDetailPageResult> {
  try {
    const court = await getCourtById(uuid);
    if (!court) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: `Court not found: ${uuid}`,
      };
    }

    const user = await getSessionUserDTO();
    let isEligible = false;
    if (user) {
      const pastBookings = await findUserPastBookingsForCourt(
        court.courtDbId,
        user.id
      );
      isEligible = pastBookings.length > 0;
    }

    const rawReviews = await getReviewsDTO(court.courtDbId);
    const reviews = rawReviews.map((r) => ({ ...r, comment: r.comment ?? '' }));

    return {
      type: ActionResult.SUCCESS,
      data: { court, isEligible, reviews },
      message: 'Court loaded.',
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

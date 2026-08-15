import 'server-only';
import type { Court } from '@/lib/types';
import type { Review } from '@/lib/types';
import { QueryError } from '@/lib/errors';
import { getCourtById } from '@/lib/queries/court';
import { getSessionUserDTO } from '@/data/auth';
import {
  getReviewsDTO,
  hasUserReviewedCourt,
  findUserPastBookingsForCourt,
} from '@/data/review-dto';

type CourtWithDbId = Court & { courtDbId: number };

export interface CourtDetailPageData {
  court: CourtWithDbId;
  isEligible: boolean;
  reviews: Review[];
}

/**
 * Fetch all data for the public court detail page.
 * Orchestrates court lookup, user eligibility, and reviews.
 * Wraps query errors in a typed QueryError so the page-level
 * error boundary can handle them uniformly.
 */
export async function getCourtDetailPageData(
  uuid: string
): Promise<CourtDetailPageData> {
  let court: CourtWithDbId;
  let isEligible = false;
  let reviews: Review[] = [];

  try {
    court = await getCourtById(uuid) as CourtWithDbId;
    if (!court) {
      throw new QueryError(`Court not found: ${uuid}`);
    }
  } catch (error) {
    throw new QueryError(
      `getCourtDetailPageData failed (court): ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const user = await getSessionUserDTO();
  if (user) {
    try {
      const [alreadyReviewed, pastBookings] = await Promise.all([
        hasUserReviewedCourt(court.courtDbId, user.id),
        findUserPastBookingsForCourt(court.courtDbId, user.id, new Date()),
      ]);
      isEligible = !alreadyReviewed && pastBookings.length > 0;
    } catch {
      // Eligibility check failure is non-fatal — user simply can't review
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

  return { court, isEligible, reviews };
}

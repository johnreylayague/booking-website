import 'server-only';

import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/utils/action-result';
import { createReviewWithCourtUpdate } from '@/data/review-dto';
import {
  findProfileIdByUserId,
  findCustomerBookingByRef,
} from '@/data/booking-dto';
import { type ReviewFormState } from '@/components/shared/_schemas/review-schema';

/**
 * Review service — auth + orchestration layer.
 *
 * The DTO (`data/review-dto.ts`) handles pure data access.
 * This service adds `requirePermission` and delegates the transaction.
 */
export async function createReviewForUser(data: {
  courtId: number;
  bookingId: string;
  rating: number;
  comment?: string;
}): Promise<ReviewFormState> {
  try {
    const result = await requirePermission(PERMISSIONS.REVIEWS_CREATE);
    if (result.type === ActionResult.UNAUTHORIZED) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'Please log in to continue',
      };
    }
    if (result.type === ActionResult.FORBIDDEN) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: result.message,
      };
    }
    if (!result.data) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'An unexpected error occurred.',
      };
    }
    const user = result.data;

    const profileId = await findProfileIdByUserId(user.id);
    if (profileId === null) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'No profile linked to your account.',
      };
    }

    const booking = await findCustomerBookingByRef(data.bookingId, user.id);
    if (!booking) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: 'Booking not found.',
      };
    }

    const { reviewId } = await createReviewWithCourtUpdate({
      courtId: data.courtId,
      bookingId: data.bookingId,
      profileId,
      rating: data.rating,
      comment: data.comment ?? '',
    });

    return {
      type: ActionResult.SUCCESS,
      data: { reviewId },
      message: 'Review submitted.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? `createReviewForUser: ${error.message}`
          : 'An unexpected error occurred.',
    };
  }
}

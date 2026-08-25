import 'server-only';

import {
  requirePermission,
  type RequirePermissionResult,
} from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/utils/action-result';
import { createReviewWithCourtUpdate } from '@/data/review-dto';

/**
 * Review service — auth + orchestration layer.
 *
 * The DTO (`data/review-dto.ts`) handles pure data access.
 * This service adds `requirePermission` and delegates the transaction.
 */
export async function createReviewForUser(data: {
  courtId: number;
  rating: number;
  comment?: string;
}): Promise<{ reviewId: string } | RequirePermissionResult> {
  try {
    const result = await requirePermission(PERMISSIONS.REVIEWS_CREATE);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }
    const user = result.data;

    const { reviewId } = await createReviewWithCourtUpdate({
      courtId: data.courtId,
      userId: user.id,
      rating: data.rating,
      comment: data.comment ?? '',
    });

    return { reviewId };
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

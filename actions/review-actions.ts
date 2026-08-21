'use server';

import { createReviewForUser } from '@/services/review-service';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  reviewCreateSchema,
  ReviewFormState,
} from '@/components/shared/_schema/review-schema';
import { ActionResult } from '@/lib/utils/action-result';
import { ROUTES } from '@/constants/routes-paths';

export async function submitReview(data: {
  courtDbId: number;
  rating: number;
  comment?: string;
}): Promise<ReviewFormState> {
  const parsed = reviewCreateSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const result = await createReviewForUser(parsed.data);
    if ('type' in result) {
      if (result.type === ActionResult.UNAUTHORIZED) {
        return {
          type: ActionResult.UNAUTHORIZED,
          message: 'Please log in to continue',
        };
      }
      if (result.type === ActionResult.FORBIDDEN) {
        return {
          type: ActionResult.FORBIDDEN,
          message: result.message,
        };
      }
      // `RequirePermissionResult.SUCCESS` shouldn't occur — `requireAuth` already authenticated.
      return {
        type: ActionResult.UNEXPECTED,
        message: 'An error occurred. Please try again.',
      };
    }
    revalidatePath(`/courts/${parsed.data.courtDbId}`);
    revalidatePath(ROUTES.CUSTOMER_BOOKINGS);
    return {
      type: ActionResult.SUCCESS,
      reviewId: result.reviewId,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: 'You do not have permission to perform this action.',
      };
    }
    console.error('submitReview failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

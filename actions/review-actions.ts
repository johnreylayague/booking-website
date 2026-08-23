'use server';

import { createReviewForUser } from '@/services/review-service';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  reviewCreateSchema,
  ReviewFormState,
} from '@/components/shared/_schemas/review-schema';
import { ActionResult } from '@/utils/action-result';
import { ROUTES } from '@/constants/routes-paths';

export async function submitReview(data: {
  courtId: number;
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
      // `RequirePermissionResult.SUCCESS` shouldn't occur — `requireAuth` already authenticated.
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'An error occurred. Please try again.',
      };
    }
    revalidatePath('/courts', 'page');
    revalidatePath(ROUTES.CUSTOMER_BOOKINGS);
    return {
      type: ActionResult.SUCCESS,
      data: { reviewId: result.reviewId },
      message: 'Review submitted.',
    };
  } catch (error) {
    console.error('submitReview failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

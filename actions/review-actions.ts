'use server';

import { createReviewForUser } from '@/services/review-service';
import { z } from 'zod';
import {
  reviewCreateSchema,
  type ReviewFormState,
} from '@/components/shared/_schemas/review-schema';
import { ActionResult } from '@/utils/action-result';

export async function submitReview(data: {
  courtId: number;
  bookingId: string;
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

    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }

    return {
      type: ActionResult.SUCCESS,
      data: result.data,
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

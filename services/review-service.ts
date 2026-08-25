import 'server-only';

import { Prisma } from '@/prisma/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import {
  requirePermission,
  type RequirePermissionResult,
} from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/utils/action-result';

/**
 * Review service — auth + orchestration layer.
 *
 * The DTO (`data/review-dto.ts`) handles pure data access.
 * This service adds `requirePermission` and orchestrates the transaction.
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

    const reviewId = await prisma.$transaction(async (tx) => {
      // Create the review
      const review = await tx.review.create({
        data: {
          courtId: data.courtId,
          userId: user.id,
          rating: data.rating,
          comment: data.comment ?? '',
        },
      });

      // Recompute court aggregate
      const agg = await tx.review.aggregate({
        where: { courtId: data.courtId },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await tx.court.update({
        where: { id: data.courtId },
        data: {
          rating: agg._avg.rating ?? 0,
          reviewCount: agg._count.rating,
        },
      });

      return review.uuid;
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

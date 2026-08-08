import 'server-only';

import { Prisma } from '@/prisma/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/services/permission-service';
import type { PermissionString } from '@/lib/auth/permissions-seed';

export const REVIEW_KEYS = {
  view: 'reviews.view' as PermissionString,
  create: 'reviews.create' as PermissionString,
} as const;

/**
 * Review service — auth + orchestration layer.
 *
 * The DTO (`data/review-dto.ts`) handles pure data access.
 * This service adds `requirePermission` and orchestrates the transaction.
 */
export async function createReviewForUser(data: {
  courtDbId: number;
  rating: number;
  comment?: string;
}): Promise<{ reviewId: string }> {
  const user = await requirePermission(REVIEW_KEYS.create);

  return prisma.$transaction(async (tx) => {
    // Dup guard: fail if user already reviewed this court
    const existing = await tx.review.findFirst({
      where: { courtId: data.courtDbId, userId: user.id },
    });
    if (existing) {
      throw new Error('You have already reviewed this court.');
    }

    // Create the review
    const review = await tx.review.create({
      data: {
        courtId: data.courtDbId,
        userId: user.id,
        rating: data.rating,
        comment: data.comment ?? '',
      },
    });

    // Recompute court aggregate
    const agg = await tx.review.aggregate({
      where: { courtId: data.courtDbId },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await tx.court.update({
      where: { id: data.courtDbId },
      data: {
        rating: agg._avg.rating ?? 0,
        reviewCount: agg._count.rating,
      },
    });

    return { reviewId: review.uuid };
  });
}

import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { getYmdPht, formatTimeOfDay } from '@/lib/utils/date-pht';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

/**
 * Result of `data/review-dto.ts:getReviewsDTO` — one review per
 * `prisma.review.findMany` row, mapped to the DTO shape consumers expect.
 */
export interface ReviewDTO {
  id: string;
  courtId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export async function getReviewsDTO(courtDbId: number) {
  const reviews = await prisma.review.findMany({
    where: { courtId: courtDbId },
    include: { user: true },
    orderBy: { createdAt: 'desc' },
  });

  return reviews.map((r) => ({
    id: r.uuid,
    courtId: r.courtId.toString(),
    userId: r.userId,
    userName: r.user.name,
    rating: Number(r.rating),
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Input shape for `data/review-dto.ts:createReviewRecord`.
 */
export interface CreateReviewRecordInput {
  courtId: number;
  userId: string;
  rating: number;
  comment: string;
}

export async function createReviewRecord(data: {
  courtId: number;
  userId: string;
  rating: number;
  comment: string;
}): Promise<{ reviewId: string }> {
  const review = await prisma.review.create({
    data: {
      courtId: data.courtId,
      userId: data.userId,
      rating: data.rating,
      comment: data.comment,
    },
  });
  return { reviewId: review.uuid };
}

export async function findUserPastBookingsForCourt(
  courtDbId: number,
  userId: string
): Promise<{ id: string; date: string; endTime: string }[]> {
  const now = new TZDate(new Date(), TIME_ZONE);

  const rows = await prisma.booking.findMany({
    where: {
      courtId: courtDbId,
      profile: { userId },
      status: BookingStatus.COMPLETED,
      AND: [
        { date: { lt: now } },
      ],
    },
    select: {
      id: true,
      date: true,
      endTime: true,
    },
  });
  const pastBookings: { id: string; date: string; endTime: string }[] = [];

  for (const b of rows) {
    const dateStr = getYmdPht(b.date);
    const timeStr = formatTimeOfDay(b.endTime);
    const bookingEnd = new TZDate(`${dateStr}T${timeStr}`, TIME_ZONE);
    if (bookingEnd < now) {
      pastBookings.push({
        id: b.id,
        date: dateStr,
        endTime: timeStr,
      });
    }
  }

  return pastBookings;
}

import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { formatYmdPht } from '@/utils/date-format';
import { formatTimeOfDay } from '@/utils/date-pht';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';

/**
 * Result of `data/review-dto.ts:getReviewsDTO` — one review per
 * `prisma.review.findMany` row, mapped to the DTO shape consumers expect.
 */
export interface ReviewDTO {
  uuid: string;
  bookingId: string | null;
  profileId: number | null;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export async function getReviewsDTO(courtId: number) {
  const reviews = await prisma.review.findMany({
    where: { courtId },
    include: { profile: { include: { user: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return reviews.map((r) => ({
    uuid: r.uuid,
    bookingId: r.bookingId,
    profileId: r.profileId,
    userName: r.profile?.user?.name ?? 'Unknown',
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
  profileId: number;
  bookingId: string;
  rating: number;
  comment: string;
}

export async function createReviewRecord(data: {
  courtId: number;
  profileId: number;
  bookingId: string;
  rating: number;
  comment: string;
}): Promise<{ reviewId: string }> {
  const review = await prisma.review.create({
    data: {
      courtId: data.courtId,
      profileId: data.profileId,
      bookingId: data.bookingId,
      rating: data.rating,
      comment: data.comment,
    },
  });
  return { reviewId: review.uuid };
}

export async function findUserPastBookingsForCourt(
  courtId: number,
  userId: string
): Promise<{ id: string; date: string; endTime: string }[]> {
  const now = new TZDate(new Date(), TIME_ZONE);

  const rows = await prisma.booking.findMany({
    where: {
      courtId,
      profile: { userId },
      status: BookingStatus.COMPLETED,
      review: null,
      AND: [{ date: { lt: now } }],
    },
    select: {
      id: true,
      date: true,
      endTime: true,
    },
  });

  const pastBookings: { id: string; date: string; endTime: string }[] = [];

  for (const b of rows) {
    const dateStr = formatYmdPht(b.date);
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

/**
 * Creates a review and recomputes the court's aggregate rating/count in one
 * transaction.
 */
export async function createReviewWithCourtUpdate(data: {
  courtId: number;
  profileId: number;
  bookingId: string;
  rating: number;
  comment: string;
}): Promise<{ reviewId: string }> {
  return prisma.$transaction(async (tx) => {
    const review = await tx.review.create({
      data: {
        courtId: data.courtId,
        profileId: data.profileId,
        bookingId: data.bookingId,
        rating: data.rating,
        comment: data.comment,
      },
    });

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

    return { reviewId: review.uuid };
  });
}

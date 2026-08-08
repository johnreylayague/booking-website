import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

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

export async function hasUserReviewedCourt(
  courtDbId: number,
  userId: string
): Promise<boolean> {
  const review = await prisma.review.findFirst({
    where: { courtId: courtDbId, userId },
  });
  return !!review;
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
  userId: string,
  now: Date
): Promise<{ id: string; date: string; endTime: string }[]> {
  const rows = await prisma.booking.findMany({
    where: {
      courtId: courtDbId,
      userId,
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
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
  return rows
    .filter((b) => {
      const dateStr = b.date.toISOString().split('T')[0];
      // endTime comes back from Prisma as a Date object with epoch date.
      // Extract HH:MM:SS via toISOString then slice.
      const timeStr = b.endTime.toISOString().slice(11, 19);
      const bookingEnd = new Date(`${dateStr}T${timeStr}Z`);
      return bookingEnd < now;
    })
    .map((b) => ({
      id: b.id,
      date: b.date.toISOString().split('T')[0],
      endTime: b.endTime.toISOString().slice(11, 16),
    }));
}

export async function findUserReviewedCourtIds(
  userId: string,
  courtDbIds: number[]
): Promise<Set<number>> {
  const rows = await prisma.review.findMany({
    where: {
      userId,
      courtId: { in: courtDbIds },
    },
    select: { courtId: true },
  });
  return new Set(rows.map((r) => r.courtId));
}

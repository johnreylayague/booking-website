import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { formatTimeOfDay } from './dto-helpers';
import { getYmdPht } from '@/lib/operating-hours';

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
      profile: { userId },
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
  const pastBookings: { id: string; date: string; endTime: string }[] = [];

  for (const b of rows) {
    const dateStr = getYmdPht(b.date);
    const timeStr = formatTimeOfDay(b.endTime);
    const bookingEnd = new Date(`${dateStr}T${timeStr}:00+08:00`);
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

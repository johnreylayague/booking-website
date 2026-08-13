// data/availability-dto.ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';

/**
 * Availability DTO — pure data access.
 *
 * Every function is a thin wrapper around `prisma.court.*` or `prisma.blockedSlot.*`.
 * No session check, no permission check, no auth throws, no string parsing.
 * Auth + business rules live in `lib/services/availability-service.ts`.
 */

/** Find all courts, with their venue name. */
export async function findAllCourts(): Promise<CourtDTO[]> {
  const courts = await prisma.court.findMany({
    include: {
      venue: {
        select: { name: true },
      },
    },
    orderBy: { name: 'asc' },
  });

  return courts.map((court) => ({
    id: court.id,
    uuid: court.uuid,
    name: court.name,
    venueName: court.venue.name,
  }));
}

/**
 * Find blocked slots for a court on a given date. Filtering is done in code
 * (compares ISO date strings) to avoid timezone issues with date comparisons.
 */
export async function findBlockedSlotsForCourtOnDate(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  const blockedSlots = await prisma.blockedSlot.findMany({
    where: {
      courtId,
    },
    orderBy: { time: 'asc' },
  });

  return blockedSlots
    .filter((slot) => {
      return slot.date.toISOString().split('T')[0] === dateStr;
    })
    .map((slot) => {
      return {
        id: slot.id,
        courtId: slot.courtId,
        date: slot.date.toISOString().split('T')[0],
        time: slot.time.toISOString().slice(11, 16),
        reason: slot.reason,
      };
    });
}

/** Create a blocked-slot record. Caller is responsible for auth and for
 *  parsing the date/time strings (use `parseLocalDate` / `parseTimeOfDay`
 *  from `@/data/dto-helpers`). */
export async function createBlockedSlotRecord(input: {
  courtId: number;
  date: Date;
  time: Date;
}): Promise<void> {
  await prisma.blockedSlot.create({
    data: input,
  });
}

/** Delete blocked-slot records matching a court + date + time. */
export async function deleteBlockedSlotRecord(input: {
  courtId: number;
  date: Date;
  time: Date;
}): Promise<void> {
  await prisma.blockedSlot.deleteMany({
    where: input,
  });
}
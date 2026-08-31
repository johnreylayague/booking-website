// data/availability-dto.ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO, BlockedSlotDTO } from '@/types/availability';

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
/**
 * Operating hours window — exposed slot-by-slot. `availableHours` is
 * sorted ascending (0..23 PHT). `closed: true` forces an empty array
 * regardless of any stored slots.
 */
export type OperatingHoursWindow = {
  closed: boolean;
  availableHours: number[]; // sorted 0..23 PHT
};

/**
 * Look up the operating hours window for a court on a specific PHT
 * day-of-week (0 = Sunday). Returns null when the court has no
 * operating-hours row for that day.
 */
export async function getAvailableHoursForPhtDay(
  courtId: number,
  phtDayOfWeek: number
): Promise<OperatingHoursWindow | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek: phtDayOfWeek },
    select: {
      closed: true,
      slots: { select: { hour: true } },
    },
  });
  if (!row) return null;
  return {
    closed: row.closed,
    availableHours: row.closed
      ? []
      : row.slots.map((s) => s.hour).sort((a, b) => a - b),
  };
}

export interface OperatingHoursDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  hours: number[]; // 0..23 PHT
  closed: boolean;
}

export interface OperatingHoursByCourtDTO {
  courtUuid: string;
  courtName: string;
  hours: OperatingHoursDTO[];
}

export async function getOperatingHoursGroupedByCourt(): Promise<
  OperatingHoursByCourtDTO[]
> {
  const operatingHours = await prisma.operatingHours.findMany({
    include: {
      court: { select: { id: true, uuid: true, name: true } },
      slots: { select: { hour: true } },
    },
    orderBy: [{ court: { name: 'asc' } }, { dayOfWeek: 'asc' }],
  });

  const items: OperatingHoursDTO[] = operatingHours.map((oh) => ({
    uuid: oh.uuid,
    courtId: oh.courtId,
    courtUuid: oh.court.uuid,
    courtName: oh.court.name,
    dayOfWeek: oh.dayOfWeek,
    hours: oh.slots.map((s) => s.hour).sort((a, b) => a - b),
    closed: oh.closed,
  }));

  const grouped = new Map<string, OperatingHoursByCourtDTO>();
  for (const item of items) {
    if (!grouped.has(item.courtUuid)) {
      grouped.set(item.courtUuid, {
        courtUuid: item.courtUuid,
        courtName: item.courtName,
        hours: [],
      });
    }
    grouped.get(item.courtUuid)!.hours.push(item);
  }

  return Array.from(grouped.values()).sort((a, b) =>
    a.courtName.localeCompare(b.courtName)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Write helpers — used by services so server actions don't reach into prisma.
// ─────────────────────────────────────────────────────────────────────────────

export async function findOperatingHoursWithCourtUuid(uuid: string) {
  return prisma.operatingHours.findUnique({
    where: { uuid },
    select: { id: true, court: { select: { uuid: true } } },
  });
}

export async function replaceOperatingHoursSlots(input: {
  operatingHoursId: number;
  hours: number[];
  closed: boolean;
}) {
  return prisma.$transaction([
    prisma.operatingHourSlot.deleteMany({
      where: {
        operatingHoursId: input.operatingHoursId,
        hour: { notIn: input.hours },
      },
    }),
    ...(input.hours.length > 0
      ? [
          prisma.operatingHourSlot.createMany({
            data: input.hours.map((hour) => ({
              operatingHoursId: input.operatingHoursId,
              hour,
            })),
            skipDuplicates: true,
          }),
        ]
      : []),
    prisma.operatingHours.update({
      where: { id: input.operatingHoursId },
      data: { closed: input.closed },
    }),
  ]);
}

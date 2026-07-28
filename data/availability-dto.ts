// data/availability-dto.ts
import 'server-only';
import { prisma } from '@/lib/prisma';
import { getCurrentSession } from '@/data/auth';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';

async function requireAdmin(): Promise<void> {
  const session = await getCurrentSession();
  if (!session?.user) {
    throw new Error('Unauthorized');
  }
}

export async function getCourtsDTO(): Promise<CourtDTO[]> {
  await requireAdmin();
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

export async function getBlockedSlotsDTO(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  await requireAdmin();
  const date = new Date(dateStr);
  // Set to midnight for date-only comparison
  date.setHours(0, 0, 0, 0);

  const blockedSlots = await prisma.blockedSlot.findMany({
    where: {
      courtId,
      date,
    },
    orderBy: { time: 'asc' },
  });

  return blockedSlots.map((slot) => ({
    id: slot.id,
    courtId: slot.courtId,
    date: slot.date.toISOString().split('T')[0],
    time: slot.time.toString().slice(0, 5), // e.g. "09:00"
    reason: slot.reason,
  }));
}

export async function createBlockedSlotDTO(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requireAdmin();
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  // Parse time string "HH:mm" to create a time value
  const time = new Date('1970-01-01T' + timeStr + ':00');

  await prisma.blockedSlot.create({
    data: {
      courtId,
      date,
      time,
    },
  });
}

export async function deleteBlockedSlotDTO(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requireAdmin();
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  const time = new Date('1970-01-01T' + timeStr + ':00');

  await prisma.blockedSlot.deleteMany({
    where: {
      courtId,
      date,
      time,
    },
  });
}

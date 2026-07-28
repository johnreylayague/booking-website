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

  // Parse date string "yyyy-MM-dd" manually to avoid timezone issues
  const [year, month, day] = dateStr.split('-').map(Number);
  // Create date at local midnight
  const date = new Date(year, month - 1, day);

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

  // Parse date string "yyyy-MM-dd" manually to avoid timezone issues
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  // Parse time string "HH:mm" to create a time value on 1970-01-01
  const [hours, minutes] = timeStr.split(':').map(Number);
  const time = new Date(1970, 0, 1, hours, minutes);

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

  // Parse date string "yyyy-MM-dd" manually to avoid timezone issues
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  // Parse time string "HH:mm" to create a time value on 1970-01-01
  const [hours, minutes] = timeStr.split(':').map(Number);
  const time = new Date(1970, 0, 1, hours, minutes);

  await prisma.blockedSlot.deleteMany({
    where: {
      courtId,
      date,
      time,
    },
  });
}

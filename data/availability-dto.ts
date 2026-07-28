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

  // Query all blocked slots for this court, then filter by date string
  // This avoids timezone issues with date comparisons
  const blockedSlots = await prisma.blockedSlot.findMany({
    where: {
      courtId,
    },
    orderBy: { time: 'asc' },
  });

  return blockedSlots
    .filter((slot) => {
      // Convert to local date string for comparison
      const localDate = new Date(slot.date.getTime() + slot.date.getTimezoneOffset() * 60000);
      console.log(`=---------------------=`)
      console.log(localDate.toISOString().split('T')[0]);
      console.log(dateStr);
      console.log(slot.date);
      console.log(`=---------------------=`)
      return localDate.toISOString().split('T')[0] === dateStr;
    })
    .map((slot) => {
      const localDate = new Date(slot.date.getTime() + slot.date.getTimezoneOffset() * 60000);
      return {
        id: slot.id,
        courtId: slot.courtId,
        date: localDate.toISOString().split('T')[0],
        time: slot.time.toISOString().slice(11, 16),
        reason: slot.reason,
      };
    });
}

export async function createBlockedSlotDTO(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requireAdmin();

  // Parse date string "yyyy-MM-dd" as local date
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(`${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);

  // Parse time string "HH:mm" to create a UTC time
  const [hours, minutes] = timeStr.split(':').map(Number);
  const time = new Date(Date.UTC(1970, 0, 1, hours, minutes));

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

  // Parse date string "yyyy-MM-dd" as local date
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(`${String(year)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);

  // Parse time string "HH:mm" to create a UTC time
  const [hours, minutes] = timeStr.split(':').map(Number);
  const time = new Date(Date.UTC(1970, 0, 1, hours, minutes));

  await prisma.blockedSlot.deleteMany({
    where: {
      courtId,
      date,
      time,
    },
  });
}

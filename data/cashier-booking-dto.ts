import 'server-only';
import { prisma } from '@/lib/prisma';

export async function getCashierTodaySnapshot() {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10);
  const dayOfWeek = today.getUTCDay();

  const [courts, blockedSlots, existingBookings] = await Promise.all([
    prisma.court.findMany({
      where: { operatingHours: { some: { dayOfWeek, closed: false } } },
      include: {
        venue: { select: { name: true } },
        sportType: { select: { name: true } },
        operatingHours: { where: { dayOfWeek }, take: 1 },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.blockedSlot.findMany({
      where: { date: new Date(`${dateStr}T00:00:00Z`) },
      select: { courtId: true, time: true },
    }),
    prisma.booking.findMany({
      where: {
        date: new Date(`${dateStr}T00:00:00Z`),
        status: { in: ['CONFIRMED', 'COMPLETED'] },
      },
      select: { courtId: true, startTime: true, endTime: true },
    }),
  ]);

  return { date: dateStr, dayOfWeek, courts, blockedSlots, existingBookings };
}

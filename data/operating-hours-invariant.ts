import { prisma } from '@/lib/prisma';

export async function ensureOperatingHoursInvariant(): Promise<void> {
  const courts = await prisma.court.findMany({
    select: { id: true },
  });

  for (const court of courts) {
    const existing = await prisma.operatingHours.findMany({
      where: { courtId: court.id },
      select: { dayOfWeek: true },
    });

    const existingDays = new Set(existing.map((oh) => oh.dayOfWeek));
    const missingDays = [0, 1, 2, 3, 4, 5, 6].filter(
      (d) => !existingDays.has(d)
    );

    if (missingDays.length > 0) {
      await prisma.operatingHours.createMany({
        data: missingDays.map((dayOfWeek) => ({
          courtId: court.id,
          dayOfWeek,
          openTime: new Date('1970-01-01T06:00:00'),
          closeTime: new Date('1970-01-01T22:00:00'),
          closed: false,
        })),
      });
    }
  }
}

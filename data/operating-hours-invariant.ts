import { prisma } from '@/lib/prisma';

const DEFAULT_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6..22

export async function ensureOperatingHoursInvariant(): Promise<void> {
  const courts = await prisma.court.findMany({
    select: { id: true },
  });

  for (const court of courts) {
    const existing = await prisma.operatingHours.findMany({
      where: { courtId: court.id },
      select: { id: true, dayOfWeek: true },
    });

    const existingDays = new Set(existing.map((oh) => oh.dayOfWeek));
    const missingDays = [0, 1, 2, 3, 4, 5, 6].filter(
      (d) => !existingDays.has(d)
    );

    if (missingDays.length > 0) {
      console.warn(
        `ensureOperatingHoursInvariant: court ${court.id} was missing days [${missingDays.join(', ')}] — backfilled with hours 6–22.`
      );
      await prisma.operatingHours.createMany({
        data: missingDays.map((dayOfWeek) => ({
          courtId: court.id,
          dayOfWeek,
          closed: false,
        })),
      });
      const newRows = await prisma.operatingHours.findMany({
        where: { courtId: court.id, dayOfWeek: { in: missingDays } },
        select: { id: true, dayOfWeek: true },
      });
      await prisma.operatingHourSlot.createMany({
        data: newRows.flatMap((row) =>
          DEFAULT_HOURS.map((hour) => ({
            operatingHoursId: row.id,
            hour,
          }))
        ),
      });
    }
  }
}

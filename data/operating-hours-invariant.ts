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
      // Surface the backfill. Without this the invariant heals silently, so a
      // court that lost rows looks identical to one that was configured with
      // these exact defaults — masking data loss on every page render.
      console.warn(
        `ensureOperatingHoursInvariant: court ${court.id} was missing days [${missingDays.join(', ')}] — backfilled with 06:00-22:00 open.`
      );
      await prisma.operatingHours.createMany({
        data: missingDays.map((dayOfWeek) => ({
          courtId: court.id,
          dayOfWeek,
          openTime: new Date('1970-01-01T06:00:00+08:00'),
          closeTime: new Date('1970-01-01T22:00:00+08:00'),
          closed: false,
        })),
      });
    }
  }
}

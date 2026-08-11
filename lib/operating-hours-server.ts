import 'server-only';
import { prisma } from '@/lib/prisma';
import type { OperatingHoursWindow } from '@/lib/operating-hours';

export async function getOperatingHoursForPhtDay(
  courtId: number,
  phtDayOfWeek: number
): Promise<OperatingHoursWindow | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek: phtDayOfWeek },
    select: { closed: true, openTime: true, closeTime: true },
  });
  if (!row) return null;
  // Writers store PHT via +08:00, so the stored Date embeds the UTC hour
  // (= PHT hour - 8). Apply the inverse shift so openHour/closeHour are
  // PHT wall-clock hours, matching startH/endH from parsePhtTimeOfDay.
  const openPhtHour = (row.openTime.getUTCHours() + 8) % 24;
  const closePhtHour = (row.closeTime.getUTCHours() + 8) % 24;
  return {
    closed: row.closed,
    openHour: openPhtHour,
    closeHour: closePhtHour,
  };
}
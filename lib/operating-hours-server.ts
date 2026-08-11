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
  return {
    closed: row.closed,
    openHour: row.openTime.getUTCHours(),
    closeHour: row.closeTime.getUTCHours(),
  };
}
import 'server-only';
import { prisma } from '@/lib/prisma';

export type OperatingHoursWindow = {
  closed: boolean;
  availableHours: number[]; // sorted 0..23 PHT
};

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

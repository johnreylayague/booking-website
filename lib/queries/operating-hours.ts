import { prisma } from '@/lib/prisma';
import { formatTimeOfDay } from '@/data/dto-helpers';

export interface OperatingHoursDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  openTime: string; // "HH:mm"
  closeTime: string; // "HH:mm"
  closed: boolean;
}

export interface OperatingHoursByCourtDTO {
  courtUuid: string;
  courtName: string;
  hours: OperatingHoursDTO[];
}

export async function getOperatingHoursGroupedByCourt(): Promise<OperatingHoursByCourtDTO[]> {
  const operatingHours = await prisma.operatingHours.findMany({
    include: {
      court: {
        select: { id: true, uuid: true, name: true },
      },
    },
    orderBy: [{ court: { name: 'asc' } }, { dayOfWeek: 'asc' }],
  });

  const items: OperatingHoursDTO[] = operatingHours.map((oh) => ({
    uuid: oh.uuid,
    courtId: oh.courtId,
    courtUuid: oh.court.uuid,
    courtName: oh.court.name,
    dayOfWeek: oh.dayOfWeek,
    openTime: formatTimeOfDay(oh.openTime),
    closeTime: formatTimeOfDay(oh.closeTime),
    closed: oh.closed,
  }));

  // Group by courtUuid in-memory
  const grouped = new Map<string, OperatingHoursByCourtDTO>();
  for (const item of items) {
    if (!grouped.has(item.courtUuid)) {
      grouped.set(item.courtUuid, {
        courtUuid: item.courtUuid,
        courtName: item.courtName,
        hours: [],
      });
    }
    grouped.get(item.courtUuid)!.hours.push(item);
  }

  // Maintain sort order: courts alphabetically, hours by dayOfWeek ascending
  return Array.from(grouped.values()).sort((a, b) =>
    a.courtName.localeCompare(b.courtName)
  );
}

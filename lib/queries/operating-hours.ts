import { prisma } from '@/lib/prisma';

export interface OperatingHoursDTO {
  uuid: string;
  courtId: number;
  courtUuid: string;
  courtName: string;
  dayOfWeek: number;
  hours: number[]; // 0..23 PHT
  closed: boolean;
}

export interface OperatingHoursByCourtDTO {
  courtUuid: string;
  courtName: string;
  hours: OperatingHoursDTO[];
}

export function formatSlotLabel(hours: number[]): string {
  if (hours.length === 0) return 'Closed all day';
  const sorted = [...hours].sort((a, b) => a - b);
  const pad = (n: number) => String(n).padStart(2, '0');
  const runs: string[] = [];
  let runStart = sorted[0];
  let runEnd = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === runEnd + 1) {
      runEnd = sorted[i];
    } else {
      runs.push(`${pad(runStart)}:00 – ${pad(runEnd + 1)}:00`);
      runStart = sorted[i];
      runEnd = sorted[i];
    }
  }
  runs.push(`${pad(runStart)}:00 – ${pad(runEnd + 1)}:00`);
  return runs.join(', ');
}

export async function getOperatingHoursGroupedByCourt(): Promise<OperatingHoursByCourtDTO[]> {
  const operatingHours = await prisma.operatingHours.findMany({
    include: {
      court: {
        select: { id: true, uuid: true, name: true },
      },
      slots: {
        select: { hour: true },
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
    hours: oh.slots.map((s) => s.hour).sort((a, b) => a - b),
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

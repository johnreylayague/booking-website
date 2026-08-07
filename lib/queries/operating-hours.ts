import { prisma } from '@/lib/prisma';
import { format } from 'date-fns';
import type { PaginationParams, PaginatedResult } from '@/lib/types';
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

export async function getOperatingHours(
  params: PaginationParams
): Promise<PaginatedResult<OperatingHoursDTO>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? { court: { name: { contains: search } } }
    : {};

  const [operatingHours, total] = await Promise.all([
    prisma.operatingHours.findMany({
      where,
      include: {
        court: {
          select: { id: true, uuid: true, name: true },
        },
      },
      orderBy: [{ court: { name: 'asc' } }, { dayOfWeek: 'asc' }],
      skip,
      take: pageSize,
    }),
    prisma.operatingHours.count({ where }),
  ]);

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

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

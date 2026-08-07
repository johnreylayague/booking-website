import { prisma } from '@/lib/prisma';
import { format } from 'date-fns';
import type { PaginationParams, PaginatedResult } from '@/lib/types';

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

  const items: OperatingHoursDTO[] = operatingHours.map((oh) => {
    // Use UTC methods so HH:mm is timezone-independent and matches between
    // server (Prisma) and client (React) regardless of machine timezone.
    const pad = (n: number) => String(n).padStart(2, '0');
    const openStr = oh.openTime instanceof Date
      ? `${pad(oh.openTime.getUTCHours())}:${pad(oh.openTime.getUTCMinutes())}`
      : oh.openTime;
    const closeStr = oh.closeTime instanceof Date
      ? `${pad(oh.closeTime.getUTCHours())}:${pad(oh.closeTime.getUTCMinutes())}`
      : oh.closeTime;
    return {
      uuid: oh.uuid,
      courtId: oh.courtId,
      courtUuid: oh.court.uuid,
      courtName: oh.court.name,
      dayOfWeek: oh.dayOfWeek,
      openTime: String(openStr).slice(0, 5),
      closeTime: String(closeStr).slice(0, 5),
      closed: oh.closed,
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

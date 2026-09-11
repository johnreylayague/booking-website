import 'server-only';
// import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { CourtDTO } from './court-dto';
import type { PaginatedResult } from '@/types/pagination';
import { parseJsonStringArray, parseJsonCoordinates } from './court-dto';

export interface LandingStatsDTO {
  courtCount: number;
  venueCount: number;
  sportCount: number;
  avgRating: string;
}

export async function getLandingStatsDTO(): Promise<LandingStatsDTO> {
  // await connection();
  const [courtCount, venueCount, sportTypeCount, avgRating] = await Promise.all(
    [
      prisma.court.count(),
      prisma.venue.count(),
      prisma.sportType.count(),
      prisma.court.aggregate({ _avg: { rating: true } }),
    ]
  );

  return {
    courtCount,
    venueCount,
    sportCount: sportTypeCount,
    avgRating: avgRating._avg.rating
      ? Number(avgRating._avg.rating).toFixed(1)
      : '0.0',
  };
}

export type LandingCourtsPageDTO = PaginatedResult<CourtDTO>;

export async function getLandingCourtsDTO(params: {
  page: number;
  pageSize: number;
}): Promise<LandingCourtsPageDTO> {
  // await connection();
  const { page, pageSize } = params;
  const skip = (page - 1) * pageSize;

  const [courts, total] = await Promise.all([
    prisma.court.findMany({
      include: {
        venue: true,
        sportType: true,
        operatingHours: {
          include: {
            slots: { select: { hour: true }, orderBy: { hour: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.court.count(),
  ]);

  const items: CourtDTO[] = courts.map((court) => ({
    uuid: court.uuid,
    courtId: court.id,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as CourtDTO['sport'],
    sportTypeId: court.sportTypeId,
    sportTypeUuid: court.sportType.uuid,
    sportTypeName: court.sportType.name,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueId: court.venueId,
    description: court.description || '',
    images: parseJsonStringArray(court.images),
    pricePerHour: Number(court.pricePerHour),
    amenities: parseJsonStringArray(court.amenities),
    rules: parseJsonStringArray(court.rules),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => {
      const hours = oh.slots.map((s: { hour: number }) => s.hour);
      const minHour = hours[0] ?? 0;
      const maxHour = hours[hours.length - 1] ?? 0;
      const pad = (n: number) => String(n).padStart(2, '0');
      return {
        dayOfWeek: oh.dayOfWeek,
        openTime: `${pad(minHour)}:00`,
        closeTime: `${pad(maxHour + 1)}:00`,
        closed: oh.closed,
      };
    }),
    coordinates: parseJsonCoordinates(court.coordinates),
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

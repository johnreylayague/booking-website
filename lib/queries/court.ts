import { prisma } from '@/lib/prisma';
import { Court, PaginationParams, PaginatedResult } from '@/lib/types';
import { parseJsonStringArray, parseJsonCoordinates } from '@/data/court-dto';
import { formatTimeOfDay } from '@/data/dto-helpers';

export async function getSportTypeByUuid(uuid: string) {
  return prisma.sportType.findUnique({ where: { uuid } });
}

export async function getVenueByUuid(uuid: string) {
  return prisma.venue.findUnique({ where: { uuid } });
}

export async function getCourts(
  params: PaginationParams
): Promise<PaginatedResult<Court>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        name: {
          contains: search,
        },
      }
    : {};

  const [courts, total] = await Promise.all([
    prisma.court.findMany({
      where,
      include: {
        venue: true,
        sportType: true,
        operatingHours: true,
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.court.count({ where }),
  ]);

  const items: Court[] = courts.map((court) => ({
    id: court.uuid,
    uuid: court.uuid,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as Court['sport'],
    sportTypeDbId: court.sportTypeId,
    sportTypeUuid: court.sportType.uuid,
    sportTypeName: court.sportType.name,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: parseJsonStringArray(court.images),
    pricePerHour: Number(court.pricePerHour),
    amenities: parseJsonStringArray(court.amenities),
    rules: parseJsonStringArray(court.rules),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: formatTimeOfDay(oh.openTime),
      closeTime: formatTimeOfDay(oh.closeTime),
      closed: oh.closed,
    })),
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

export async function getCourtById(uuid: string): Promise<Court | null> {
  const court = await prisma.court.findUnique({
    where: { uuid },
    include: {
      venue: true,
      sportType: true,
      operatingHours: true,
    },
  });

  if (!court) return null;

  return {
    id: court.uuid,
    uuid: court.uuid,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as Court['sport'],
    sportTypeDbId: court.sportTypeId,
    sportTypeUuid: court.sportType.uuid,
    sportTypeName: court.sportType.name,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: Array.isArray(court.images)
      ? court.images
      : typeof court.images === 'string'
        ? JSON.parse(court.images)
        : [],
    pricePerHour: Number(court.pricePerHour),
    amenities: Array.isArray(court.amenities)
      ? court.amenities
      : typeof court.amenities === 'string'
        ? JSON.parse(court.amenities)
        : [],
    rules: Array.isArray(court.rules)
      ? court.rules
      : typeof court.rules === 'string'
        ? JSON.parse(court.rules)
        : [],
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: formatTimeOfDay(oh.openTime),
      closeTime: formatTimeOfDay(oh.closeTime),
      closed: oh.closed,
    })),
    coordinates: court.coordinates
      ? (JSON.parse(court.coordinates as string) as { lat: number; lng: number })
      : undefined,
  };
}

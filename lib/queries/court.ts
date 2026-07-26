import { prisma } from '@/lib/prisma';
import { Court, PaginationParams, PaginatedResult } from '@/lib/types';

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
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: court.images as string[],
    pricePerHour: Number(court.pricePerHour),
    amenities: court.amenities as string[],
    rules: court.rules as string[],
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: oh.openTime.toString().slice(0, 5),
      closeTime: oh.closeTime.toString().slice(0, 5),
      closed: oh.closed,
    })),
    coordinates: court.coordinates as { lat: number; lng: number } | undefined,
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
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venueId,
    description: court.description || '',
    images: JSON.parse(court.images as string),
    pricePerHour: Number(court.pricePerHour),
    amenities: JSON.parse(court.amenities as string),
    rules: JSON.parse(court.rules as string),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: oh.openTime.toString().slice(0, 5),
      closeTime: oh.closeTime.toString().slice(0, 5),
      closed: oh.closed,
    })),
    coordinates: court.coordinates
      ? (JSON.parse(court.coordinates as string) as { lat: number; lng: number })
      : undefined,
  };
}

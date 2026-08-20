import { prisma } from '@/lib/prisma';
import { Court, PaginationParams, PaginatedResult } from '@/lib/types';
import { parseJsonStringArray, parseJsonCoordinates } from '@/data/court-dto';
import { formatTimeOfDay } from '@/lib/utils/date-pht';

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
        operatingHours: {
          include: { slots: { select: { hour: true }, orderBy: { hour: 'asc' } } },
        },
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
    courtDbId: court.id,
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

export async function getCourtById(uuid: string): Promise<Court & { courtDbId: number } | null> {
  const court = await prisma.court.findUnique({
    where: { uuid },
    include: {
      venue: true,
      sportType: true,
      operatingHours: {
        include: { slots: { select: { hour: true }, orderBy: { hour: 'asc' } } },
      },
    },
  });

  if (!court) return null;

  return {
    id: court.uuid,
    uuid: court.uuid,
    courtDbId: court.id,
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
    coordinates: court.coordinates
      ? (JSON.parse(court.coordinates as string) as { lat: number; lng: number })
      : undefined,
  };
}

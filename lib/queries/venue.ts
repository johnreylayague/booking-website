import { prisma } from '@/lib/prisma';
import { PaginatedResult, PaginationParams } from '@/lib/types';

export interface VenueOption {
  uuid: string;
  dbId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
}
export interface Venue {
  id: string;
  uuid: string;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  createdAt: Date;
  updatedAt: Date;
  courtCount: number;
}

export async function getVenues(): Promise<VenueOption[]> {
  const venues = await prisma.venue.findMany({
    orderBy: { name: 'asc' },
  });

  return venues.map(({ uuid, id, name, address, location, coordinates }) => ({
    uuid,
    dbId: id,
    name,
    address,
    location,
    coordinates: (coordinates == null ? undefined : coordinates) as { lat: number; lng: number } | undefined,
  }));
}

export async function getVenuesPaginated(
  params: PaginationParams
): Promise<PaginatedResult<Venue>> {
  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { name: { contains: search } },
          { address: { contains: search } },
          { location: { contains: search } },
        ],
      }
    : {};

  const [venues, total] = await Promise.all([
    prisma.venue.findMany({
      where,
      include: {
        _count: { select: { courts: true } },
      },
      orderBy: { name: 'asc' },
      skip,
      take: pageSize,
    }),
    prisma.venue.count({ where }),
  ]);

  const items: Venue[] = venues.map((venue) => ({
    id: venue.uuid,
    uuid: venue.uuid,
    name: venue.name,
    address: venue.address,
    location: venue.location,
    coordinates: (venue.coordinates == null ? undefined : venue.coordinates) as { lat: number; lng: number } | undefined,
    createdAt: venue.createdAt,
    updatedAt: venue.updatedAt,
    courtCount: venue._count.courts,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

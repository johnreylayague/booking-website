import 'server-only';
import { prisma } from '@/lib/prisma';
import { parseJsonCoordinates } from './court-dto';
import type { PaginatedResult, PaginationParams } from './pagination';

/**
 * Venue DTO — pure data access.
 *
 * The `VenueDTO` interface is declared locally above `getVenueDTO`, the
 * function that primarily produces it. Components import it from this
 * file's regular exports.
 */

/**
 * Result of `data/venue-dto.ts:getVenueDTO` — the venue shape used by
 * admin management pages and the venue-detail consumer.
 */
export interface VenueDTO {
  id: string;
  uuid: string;
  venueId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  createdAt: string;
  updatedAt: string;
  courtCount: number;
}

export async function getVenueDTO(uuid: string): Promise<VenueDTO | null> {
  const venue = await prisma.venue.findUnique({
    where: { uuid },
    include: {
      _count: { select: { courts: true } },
    },
  });

  if (!venue) return null;

  return {
    id: venue.uuid,
    uuid: venue.uuid,
    venueId: venue.id,
    name: venue.name,
    address: venue.address,
    location: venue.location,
    coordinates: parseJsonCoordinates(venue.coordinates),
    createdAt: venue.createdAt.toISOString(),
    updatedAt: venue.updatedAt.toISOString(),
    courtCount: venue._count.courts,
  };
}

/**
 * Venue option DTO — slim shape used by select / dropdown consumers
 * (e.g. the court-add form's venue picker). Includes the raw DB id
 * for callers that need it (e.g. server-action foreign-key writes).
 */
export interface VenueOption {
  uuid: string;
  dbId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
}

/**
 * Full venue list (no pagination) — for select / dropdown consumers.
 * Ordered by name asc.
 */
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
    coordinates: (coordinates == null ? undefined : coordinates) as
      | {
          lat: number;
          lng: number;
        }
      | undefined,
  }));
}

/**
 * Full Venue row DTO for the admin venues table — includes created/updated
 * timestamps and courtCount. Search matches name / address / location.
 */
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

/**
 * Paginated venue list for the admin venues table. Search matches
 * name / address / location.
 */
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
    coordinates: (venue.coordinates == null ? undefined : venue.coordinates) as
      | {
          lat: number;
          lng: number;
        }
      | undefined,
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

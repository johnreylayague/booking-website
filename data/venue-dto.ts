import 'server-only';
import { prisma } from '@/lib/prisma';
import { parseJsonCoordinates } from './court-dto';
import type { PaginatedResult, PaginationParams } from '@/types/pagination';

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

/**
 * Write-side helpers — pure prisma calls for venue CRUD.
 *
 * No auth, no permission checks, no coordinate parsing.
 * `services/admin-venue-service.ts` is responsible for orchestration
 * (auth + coordinate parsing + booking-existence guard for delete).
 */

export interface CreateVenueInput {
  name: string;
  address: string;
  location: string;
  /** Pre-stringified JSON. Pass `null` to skip coordinates. */
  coordinates: string | null;
}

export async function createVenue(
  input: CreateVenueInput
): Promise<{ uuid: string; name: string }> {
  const venue = await prisma.venue.create({
    data: {
      name: input.name,
      address: input.address,
      location: input.location,
      coordinates: input.coordinates,
    },
    select: { uuid: true, name: true },
  });
  return { uuid: venue.uuid, name: venue.name };
}

export async function updateVenueByUuid(
  uuid: string,
  input: CreateVenueInput
): Promise<{ uuid: string; name: string }> {
  const venue = await prisma.venue.update({
    where: { uuid },
    data: {
      name: input.name,
      address: input.address,
      location: input.location,
      coordinates: input.coordinates,
    },
    select: { uuid: true, name: true },
  });
  return { uuid: venue.uuid, name: venue.name };
}

export async function deleteVenueByUuid(uuid: string): Promise<void> {
  await prisma.venue.delete({ where: { uuid } });
}

/** Resolve a venue's public UUID to its DB id. Returns `null` when missing. */
export async function findVenueDbIdByUuid(
  uuid: string
): Promise<number | null> {
  const venue = await prisma.venue.findUnique({
    where: { uuid },
    select: { id: true },
  });
  return venue?.id ?? null;
}

/** Returns true when at least one court belongs to this venue. */
export async function venueHasCourts(venueId: number): Promise<boolean> {
  const court = await prisma.court.findFirst({
    where: { venueId },
    select: { id: true },
  });
  return court !== null;
}

/** Returns true when at least one booking exists for any court under this venue. */
export async function venueHasBookings(venueId: number): Promise<boolean> {
  const booking = await prisma.booking.findFirst({
    where: { court: { venueId } },
    select: { id: true },
  });
  return booking !== null;
}


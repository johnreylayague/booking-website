import 'server-only';
import { prisma } from '@/lib/prisma';
import type { VenueDTO } from './dto-types';
import { parseJsonCoordinates } from './court-dto';

/**
 * Venue DTO — pure data access.
 *
 * Single function `getVenueDTO`. The `VenueDTO` interface itself lives in
 * `data/dto-types.ts` (not here) so components can import it without
 * pulling in this file's `server-only` / Prisma surface.
 */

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
    venueDbId: venue.id,
    name: venue.name,
    address: venue.address,
    location: venue.location,
    coordinates: parseJsonCoordinates(venue.coordinates),
    createdAt: venue.createdAt.toISOString(),
    updatedAt: venue.updatedAt.toISOString(),
    courtCount: venue._count.courts,
  };
}

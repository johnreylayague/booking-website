import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO } from './dto-types';
import { formatTimeOfDay } from './dto-helpers';

/**
 * Court DTO — pure data access.
 *
 * Single function `getCourtDTO`. The `CourtDTO` interface itself lives in
 * `data/dto-types.ts` (not here) so the booking-panel components can
 * import it without pulling in this file's `server-only` / Prisma surface.
 *
 * No session check, no permission check. Auth lives in
 * `lib/services/page-service.ts` (`requirePageAccess`).
 */

export async function getCourtDTO(uuid: string): Promise<CourtDTO | null> {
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
    courtDbId: court.id,
    name: court.name,
    sport: court.sportType.name as CourtDTO['sport'],
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venue.id,
    sportTypeDbId: court.sportType.id,
    sportTypeUuid: court.sportType.uuid,
    sportTypeName: court.sportType.name,
    description: court.description ?? '',
    images: court.images as string[],
    pricePerHour: Number(court.pricePerHour),
    amenities: court.amenities as string[],
    rules: court.rules as string[],
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: formatTimeOfDay(oh.openTime),
      closeTime: formatTimeOfDay(oh.closeTime),
      closed: oh.closed,
    })),
    coordinates: court.coordinates as { lat: number; lng: number } | undefined,
  };
}
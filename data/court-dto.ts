import 'server-only';
import { prisma } from '@/lib/prisma';
import type { CourtDTO } from './dto-types';
import { formatTimeOfDay } from '@/lib/utils/date-pht';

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
    sport: court.sportType.name as CourtDTO['sport'],
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venue.id,
    sportTypeDbId: court.sportType.id,
    sportTypeUuid: court.sportType.uuid,
    sportTypeName: court.sportType.name,
    description: court.description ?? '',
    // Prisma 7's `client` generator returns Json columns as `string | null`
    // at runtime; parse before handing to the typed DTO.
    images: parseJsonStringArray(court.images),
    pricePerHour: Number(court.pricePerHour),
    amenities: parseJsonStringArray(court.amenities),
    rules: parseJsonStringArray(court.rules),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    operatingHours: court.operatingHours.map((oh) => {
      const hours = oh.slots.map((s) => s.hour);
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
  };
}

export function parseJsonStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((v): v is string => typeof v === 'string');
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      // fall through to empty array
    }
  }
  return [];
}

export function parseJsonCoordinates(
  value: unknown
): { lat: number; lng: number } | undefined {
  if (value == null) return undefined;
  if (typeof value === 'object' && 'lat' in value && 'lng' in value) {
    const v = value as { lat: number; lng: number };
    if (typeof v.lat === 'number' && typeof v.lng === 'number') {
      return v;
    }
  }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'lat' in parsed &&
        'lng' in parsed
      ) {
        const v = parsed as { lat: number; lng: number };
        if (typeof v.lat === 'number' && typeof v.lng === 'number') {
          return v;
        }
      }
    } catch {
      // fall through to undefined
    }
  }
  return undefined;
}
import 'server-only';
import { prisma } from '@/lib/prisma';
import type { PaginatedResult, PaginationParams } from '@/types/pagination';

/**
 * Court DTO — pure data access.
 *
 * The `CourtDTO` and `SportType` interfaces are declared locally above
 * `getCourtDTO`, the function that primarily produces them. Booking-panel
 * and admin-court components import the types from this file's regular
 * exports.
 *
 * No session check, no permission check. Auth lives in
 * `lib/services/page-service.ts` (`requirePageAccess`).
 */

/** Court with nested operatingHours and slots — returned by createCourtRecord. */
export interface CourtWithOperatingHours {
  id: number;
  uuid: string;
  venueId: number;
  name: string;
  sportTypeId: number;
  description: string | null;
  images: string;
  pricePerHour: unknown;
  amenities: string;
  rules: string;
  rating: unknown;
  reviewCount: number;
  location: string;
  coordinates: string | null;
  createdAt: Date;
  updatedAt: Date;
  operatingHours: {
    id: number;
    courtId: number;
    dayOfWeek: number;
    closed: boolean;
    slots: { id: number; operatingHoursId: number; hour: number }[];
  }[];
}

/**
 * Sport-type discriminator used by `CourtDTO['sport']` and by the public
 * court card's `Record<SportType, string>` label map.
 */
export type SportType = 'tennis' | 'basketball' | 'badminton' | 'pickleball';

/**
 * Result of `data/court-dto.ts:getCourtDTO` — the full court shape the
 * booking panel and public court page render.
 */
export interface CourtDTO {
  uuid: string;
  courtId: number;
  name: string;
  sport: SportType;
  venue: string;
  venueUuid: string;
  venueId: number;
  sportTypeId: number;
  sportTypeUuid: string;
  sportTypeName: string;
  description: string;
  images: string[];
  pricePerHour: number;
  amenities: string[];
  rules: string[];
  rating: number;
  reviewCount: number;
  location: string;
  operatingHours: {
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    closed: boolean;
  }[];
  coordinates?: { lat: number; lng: number };
}

export async function getCourtDTO(uuid: string): Promise<CourtDTO | null> {
  const court = await prisma.court.findUnique({
    where: { uuid },
    include: {
      venue: true,
      sportType: true,
      operatingHours: {
        include: {
          slots: { select: { hour: true }, orderBy: { hour: 'asc' } },
        },
      },
    },
  });

  if (!court) return null;

  return {
    uuid: court.uuid,
    courtId: court.id,
    name: court.name,
    sport: court.sportType.name as CourtDTO['sport'],
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueId: court.venue.id,
    sportTypeId: court.sportType.id,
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
/**
 * Sport-type lookup by UUID. Used by court-actions to resolve form data.
 * Returns the raw Prisma row — callers should narrow before persisting.
 */
export async function getSportTypeByUuid(uuid: string) {
  return prisma.sportType.findUnique({ where: { uuid } });
}

/**
 * Venue lookup by UUID. Used by court-actions to resolve form data.
 * Returns the raw Prisma row — callers should narrow before persisting.
 */
export async function getVenueByUuid(uuid: string) {
  return prisma.venue.findUnique({ where: { uuid } });
}

/**
 * Paginated court list for the admin courts table. Returns full Court
 * shape including nested venue/sportType/operatingHours. Search matches
 * court name only.
 */
export async function getCourts(
  params: PaginationParams
): Promise<PaginatedResult<CourtDTO>> {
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
          include: {
            slots: { select: { hour: true }, orderBy: { hour: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.court.count({ where }),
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

/**
 * Court lookup by UUID with full nested venue/sportType/operatingHours
 * data. Returns null when the court doesn't exist.
 */
export async function getCourtById(uuid: string): Promise<CourtDTO | null> {
  const court = await prisma.court.findUnique({
    where: { uuid },
    include: {
      venue: true,
      sportType: true,
      operatingHours: {
        include: {
          slots: { select: { hour: true }, orderBy: { hour: 'asc' } },
        },
      },
    },
  });

  if (!court) return null;

  return {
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
      ? (JSON.parse(court.coordinates as string) as {
          lat: number;
          lng: number;
        })
      : undefined,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Write helpers — used by services (admin-court-service) so server actions
// don't reach into prisma directly.
// ─────────────────────────────────────────────────────────────────────────────

/** Default operating-hours slot range: 6 AM .. 10 PM. */
export const DEFAULT_OPERATING_HOURS = Array.from(
  { length: 17 },
  (_, i) => i + 6
);

export interface CreateCourtInput {
  name: string;
  sportTypeId: number;
  venueId: number;
  description: string;
  pricePerHour: number;
  images: string[];
  amenities: string[];
  rules: string[];
  location: string;
  coordinates?: { lat: number; lng: number };
}

/**
 * Create a court + 7-day × 17-hour operating-hours grid.
 * Returns the created court with operatingHours + slots included.
 */
export async function createCourtRecord(
  input: CreateCourtInput
): Promise<CourtWithOperatingHours> {
  return prisma.court.create({
    data: {
      name: input.name,
      sportTypeId: input.sportTypeId,
      venueId: input.venueId,
      description: input.description,
      pricePerHour: input.pricePerHour,
      images: JSON.stringify(input.images),
      amenities: JSON.stringify(input.amenities),
      rules: JSON.stringify(input.rules),
      location: input.location,
      ...(input.coordinates
        ? { coordinates: JSON.stringify(input.coordinates) }
        : {}),
      operatingHours: {
        create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
          dayOfWeek,
          closed: false,
          slots: {
            create: DEFAULT_OPERATING_HOURS.map((hour) => ({ hour })),
          },
        })),
      },
    },
    include: { operatingHours: { include: { slots: true } } },
  });
}

export interface UpdateCourtInput {
  name: string;
  sportTypeId: number;
  venueId: number;
  description: string;
  pricePerHour: number;
  images: string[];
  amenities: string[];
  rules: string[];
  location: string;
  coordinates?: { lat: number; lng: number };
}

export async function updateCourtRecord(
  courtUuid: string,
  input: UpdateCourtInput
) {
  return prisma.court.update({
    where: { uuid: courtUuid },
    data: {
      name: input.name,
      sportTypeId: input.sportTypeId,
      venueId: input.venueId,
      description: input.description,
      pricePerHour: input.pricePerHour,
      images: JSON.stringify(input.images),
      amenities: JSON.stringify(input.amenities),
      rules: JSON.stringify(input.rules),
      location: input.location,
      ...(input.coordinates
        ? { coordinates: JSON.stringify(input.coordinates) }
        : {}),
    },
  });
}

/** Return just the image URLs JSON-string for a court (or null). */
export async function findCourtImages(courtUuid: string) {
  return prisma.court.findUnique({
    where: { uuid: courtUuid },
    select: { images: true },
  });
}

export async function deleteCourtRecord(courtUuid: string) {
  return prisma.court.delete({
    where: { uuid: courtUuid },
  });
}

/** Returns true when at least one booking exists for this court. */
export async function courtHasBookings(courtUuid: string): Promise<boolean> {
  const booking = await prisma.booking.findFirst({
    where: { court: { uuid: courtUuid } },
    select: { id: true },
  });
  return booking !== null;
}


import 'server-only';
import { prisma } from '@/lib/prisma';
import { SportType } from '@/lib/types';

export interface CourtDTO {
  id: string;
  uuid: string;
  courtDbId: number;
  name: string;
  sport: SportType;
  venue: string;
  venueUuid: string;
  venueDbId: number;
  sportTypeDbId: number;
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
      operatingHours: true,
    },
  });

  if (!court) return null;

  return {
    id: court.uuid,
    uuid: court.uuid,
    courtDbId: court.id,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as SportType,
    description: court.description ?? '',
    images: Array.isArray(court.images)
      ? court.images
      : JSON.parse(String(court.images)),
    pricePerHour: Number(court.pricePerHour),
    amenities: Array.isArray(court.amenities)
      ? court.amenities
      : JSON.parse(String(court.amenities)),
    rules: Array.isArray(court.rules)
      ? court.rules
      : JSON.parse(String(court.rules)),
    rating: Number(court.rating),
    reviewCount: court.reviewCount,
    location: court.location,
    coordinates: court.coordinates
      ? JSON.parse(court.coordinates as string)
      : null,
    venue: court.venue.name,
    venueUuid: court.venue.uuid,
    venueDbId: court.venue.id,
    sportTypeName: court.sportType.name,
    sportTypeUuid: court.sportType.uuid,
    sportTypeDbId: court.sportType.id,
    operatingHours: court.operatingHours.map((oh) => ({
      dayOfWeek: oh.dayOfWeek,
      openTime: oh.openTime.toString().slice(0, 5),
      closeTime: oh.closeTime.toString().slice(0, 5),
      closed: oh.closed,
    })),
  };
}

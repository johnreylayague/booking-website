import { prisma } from '@/lib/prisma';
import { Court } from '@/lib/types';

export interface VenueOption {
  uuid: string;
  dbId: number;
  name: string;
  address: string;
  location: string;
}

export interface SportTypeOption {
  uuid: string;
  name: string;
}

export type CourtResult = { error: string } | { data: Court[] };

export async function getCourts(): Promise<CourtResult> {
  try {
    const courts = await prisma.court.findMany({
      include: {
        venue: true,
        sportType: true,
        operatingHours: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: courts.map((court) => ({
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
        coordinates: court.coordinates as
          { lat: number; lng: number } | undefined,
      })),
    };
  } catch (err) {
    console.error('[DB] getCourts failed:', err);
    return { error: 'Failed to load courts. Please try again later.' };
  }
}

export interface VenueResult {
  data?: VenueOption[];
  error?: string;
}

export async function getVenues(): Promise<VenueResult> {
  try {
    const venues = await prisma.venue.findMany({
      orderBy: { name: 'asc' },
    });

    return {
      data: venues.map(({ uuid, id, name, address, location }) => ({
        uuid,
        dbId: id,
        name,
        address,
        location,
      })),
    };
  } catch (err) {
    console.error('[DB] getVenues failed:', err);
    return { error: 'Failed to load venues. Please try again later.' };
  }
}

export interface SportTypeResult {
  data?: SportTypeOption[];
  error?: string;
}

export async function getSportTypes(): Promise<SportTypeResult> {
  try {
    const sportTypes = await prisma.sportType.findMany({
      orderBy: { name: 'asc' },
    });

    return {
      data: sportTypes.map(({ uuid, name }) => ({
        uuid,
        name,
      })),
    };
  } catch (err) {
    console.error('[DB] getSportTypes failed:', err);
    return { error: 'Failed to load sport types. Please try again later.' };
  }
}

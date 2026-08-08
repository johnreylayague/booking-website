import { prisma } from '@/lib/prisma';

export interface VenueOption {
  uuid: string;
  dbId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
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
    coordinates: coordinates as { lat: number; lng: number } | undefined,
  }));
}
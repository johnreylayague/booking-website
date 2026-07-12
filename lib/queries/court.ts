import { prisma } from '@/lib/prisma';
import { Court } from '@/lib/types';

export async function getCourts(): Promise<Court[]> {
  const courts = await prisma.court.findMany({
    include: {
      venue: true,
      sportType: true,
      operatingHours: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return courts.map((court) => ({
    id: court.uuid,
    name: court.name,
    sport: court.sportType.name.toLowerCase() as Court['sport'],
    venue: court.venue.name,
    venueId: court.venue.uuid,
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
    coordinates: court.coordinates as { lat: number; lng: number } | undefined,
  }));
}

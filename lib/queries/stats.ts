import { prisma } from '@/lib/prisma';

export interface Stats {
  courtCount: number;
  venueCount: number;
  sportCount: number;
  avgRating: string;
}

export async function getStats(): Promise<Stats> {
  const [courtCount, venueCount, sportTypeCount, avgRating] = await Promise.all(
    [
      prisma.court.count(),
      prisma.venue.count(),
      prisma.sportType.count(),
      prisma.court.aggregate({ _avg: { rating: true } }),
    ]
  );

  return {
    courtCount,
    venueCount,
    sportCount: sportTypeCount,
    avgRating: avgRating._avg.rating
      ? Number(avgRating._avg.rating).toFixed(1)
      : '0.0',
  };
}

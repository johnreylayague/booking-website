import { prisma } from '@/lib/prisma';

export type StatsResult =
  | { error: string }
  | {
      courtCount: number;
      venueCount: number;
      sportCount: number;
      avgRating: string;
    };

export async function getStats(): Promise<StatsResult> {
  try {
    const [courtCount, venueCount, sportTypeCount, avgRating] =
      await Promise.all([
        prisma.court.count(),
        prisma.venue.count(),
        prisma.sportType.count(),
        prisma.court.aggregate({ _avg: { rating: true } }),
      ]);

    return {
      courtCount,
      venueCount,
      sportCount: sportTypeCount,
      avgRating: avgRating._avg.rating
        ? Number(avgRating._avg.rating).toFixed(1)
        : '0.0',
    };
  } catch (err) {
    console.error('[DB] getStats failed:', err);
    return { error: 'Failed to load statistics. Please try again later.' };
  }
}

import { prisma } from '@/lib/prisma';

export async function getStats() {
  const [courtCount, venueCount, sportCount] = await Promise.all([
    prisma.court.count(),
    prisma.venue.count(),
    prisma.sportType.count(),
  ]);

  const avgRating = await prisma.court.aggregate({
    _avg: { rating: true },
  });

  return {
    courtCount,
    venueCount,
    sportCount,
    avgRating: avgRating._avg.rating
      ? Number(avgRating._avg.rating).toFixed(1)
      : '0.0',
  };
}

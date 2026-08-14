import { CourtCard } from '@/components/shared/court-card';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { getCourts } from '@/lib/queries/court';
import { getStats } from '@/lib/queries/stats';
import { withErrorHandling } from '@/lib/queries/errors';
import { LANDING_STAT_ITEMS } from '@/constants/landing-stats';
import { getStatIcon } from '@/constants/stat-icons';

export default async function HomePage() {
  const [{ items: courts }, stats] = await Promise.all([
    withErrorHandling(() => getCourts({ page: 1, pageSize: 20 }), 'getCourts'),
    withErrorHandling(getStats, 'getStats'),
  ]);

  const { courtCount, venueCount, sportCount, avgRating } = stats;

  const statsValues = [courtCount, venueCount, sportCount, avgRating];
  const statsData = LANDING_STAT_ITEMS.map((item, i) => {
    return {
      ...item,
      value: statsValues[i],
      Icon: getStatIcon(item.iconKey),
    };
  });

  return (
    <div className="container py-8">
      <div className="mb-8 text-center">
        <h1 className="font-heading text-4xl font-extrabold tracking-tight">
          Find Your Court
        </h1>
        <p className="mt-2 text-muted-foreground">
          Book sports courts online across Metro Manila
        </p>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {statsData.map((stat) => {
          return (
            <div
              key={stat.label}
              className="rounded-lg border bg-card p-4 text-center"
            >
              <stat.Icon className="mx-auto size-6 text-primary" />
              <p className="mt-2 text-2xl font-bold">{stat.value}</p>
              <p className="text-sm text-muted-foreground">{stat.label}</p>
            </div>
          );
        })}
      </div>

      {courts.length === 0 ? (
        <Empty>
          <EmptyTitle>No courts found</EmptyTitle>
          <EmptyDescription>
            Try adjusting your filters to find more courts.
          </EmptyDescription>
        </Empty>
      ) : (
        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {courts.map((court, index) => {
            return (
              <div
                key={court.id}
                style={{
                  animationDelay: `${index * 0.1}s`,
                }}
                className="animate-fade-in-up"
              >
                <CourtCard court={court} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

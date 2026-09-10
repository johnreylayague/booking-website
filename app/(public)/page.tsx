import { Suspense } from 'react';
import { CourtCard } from './_components/court-card';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { getLandingPageData } from '@/services/landing-service';
import { ActionResult } from '@/utils/action-result';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="container py-8">
          <div className="mb-8 text-center">
            <h1 className="font-heading text-4xl font-extrabold tracking-tight">
              Find Your Court
            </h1>
            <p className="mt-2 text-muted-foreground">
              Book sports courts online across Metro Manila
            </p>
          </div>
          <p className="text-center text-muted-foreground">Loading courts...</p>
        </div>
      }
    >
      <LandingContent />
    </Suspense>
  );
}

async function LandingContent() {
  const result = await getLandingPageData();

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }

  const { stats: statsData, courts } = result.data;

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
                key={court.uuid}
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

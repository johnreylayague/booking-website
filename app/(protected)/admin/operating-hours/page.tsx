import { OperatingHoursCard } from './_components/operating-hours-card';
import { withErrorHandling } from '@/lib/queries/errors';
import { getOperatingHoursGroupedByCourt } from '@/lib/queries/operating-hours';
import { prisma } from '@/lib/prisma';
import { ensureOperatingHoursInvariant } from '@/data/operating-hours-invariant';
import { OperatingHoursSearch } from './_components/operating-hours-search';
import Link from 'next/link';

interface PageProps {
  searchParams: Promise<{ search?: string }>;
}

export default async function AdminOperatingHoursPage({
  searchParams,
}: PageProps) {
  // Page access is gated by the parent layout (app/(protected)/layout.tsx)
  // via requirePageAccess('/admin/operating-hours') which checks the Page table row.

  await ensureOperatingHoursInvariant(prisma);

  const params = await searchParams;
  const search = (params.search ?? '').trim().toLowerCase();

  const groupedResult = await withErrorHandling(
    getOperatingHoursGroupedByCourt,
    'getOperatingHoursGroupedByCourt'
  );

  const filtered = search
    ? groupedResult.filter((c) => c.courtName.toLowerCase().includes(search))
    : groupedResult;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Manage Operating Hours</h1>
          <p className="text-muted-foreground">
            Edit operating hours for your courts
          </p>
        </div>
        <OperatingHoursSearch />
      </div>

      {groupedResult.length === 0 ? (
        <p className="text-sm text-muted-foreground">No operating hours yet.</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
          <p className="text-sm text-muted-foreground">
            No courts match &quot;{params.search ?? ''}&quot;.
          </p>
          <Link
            href="/admin/operating-hours"
            className="text-sm text-primary underline underline-offset-4"
          >
            Clear search
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((courtData) => {
            return (
              <OperatingHoursCard
                key={courtData.courtUuid}
                courtData={courtData}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

'use client';

import { OperatingHoursCard } from './operating-hours-card';
import Link from 'next/link';
import type { OperatingHoursByCourtDTO } from '@/lib/queries/operating-hours';

interface OperatingHoursGridProps {
  grouped: OperatingHoursByCourtDTO[];
  filtered: OperatingHoursByCourtDTO[];
  searchValue: string;
}

export function OperatingHoursGrid({
  grouped,
  filtered,
  searchValue,
}: OperatingHoursGridProps) {
  if (grouped.length === 0) {
    return <p className="text-sm text-muted-foreground">No operating hours yet.</p>;
  }

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
        <p className="text-sm text-muted-foreground">
          No courts match &quot;{searchValue}&quot;.
        </p>
        <Link
          href="/admin/operating-hours"
          className="text-sm text-primary underline underline-offset-4"
        >
          Clear search
        </Link>
      </div>
    );
  }

  return (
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
  );
}

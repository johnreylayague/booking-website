'use client';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { CourtUtilizationRow } from '@/data/report-dto';
import { Figure } from './_primitives/figure';
import { EmptyNote } from './_primitives/empty-note';
import { heatColor } from '../_lib/heat-color';

export function CourtUtilizationSection({
  rows,
}: {
  rows: CourtUtilizationRow[];
}) {
  const ranked = [...rows].sort((a, b) => b.utilizationPct - a.utilizationPct);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Court utilization</CardTitle>
        <CardDescription>
          Hours booked against hours available, busiest court first
        </CardDescription>
      </CardHeader>
      <CardContent>
        {ranked.length === 0 ? (
          <EmptyNote>No court activity in this range.</EmptyNote>
        ) : (
          <ul className="space-y-4">
            {ranked.map((r) => {
              const fill = heatColor(r.utilizationPct);
              return (
                <li key={r.courtId} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {r.courtName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {r.venue}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Figure
                        className="text-sm font-semibold"
                        style={{ color: fill }}
                      >
                        {r.utilizationPct}%
                      </Figure>
                      <p className="text-xs text-muted-foreground">
                        <Figure>
                          {r.bookedHours}h / {r.totalHours}h
                        </Figure>
                      </p>
                    </div>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-foreground/10"
                    role="meter"
                    aria-label={`${r.courtName} utilization`}
                    aria-valuenow={r.utilizationPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{
                        width: `${Math.min(r.utilizationPct, 100)}%`,
                        backgroundColor: fill,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import type { CourtUtilizationRow } from '@/data/report-dto';

export function CourtUtilizationSection({ rows }: { rows: CourtUtilizationRow[] }) {
  return (
    <div>
      <h2 className="text-lg font-semibold mb-3">Court Utilization</h2>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Hours Booked vs Available Hours</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-muted-foreground text-sm py-8 text-center">No court data for this period.</p>
          ) : (
            <div className="space-y-4">
              {rows.map((r) => {
  return (
                <div key={r.courtId} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{r.courtName}</span>
                    <span className="text-muted-foreground">
                      {r.bookedHours}h / {r.totalHours}h ({r.utilizationPct}%)
                    </span>
                  </div>
                  <Progress value={Math.min(r.utilizationPct, 100)} className="h-2" />
                  <p className="text-xs text-muted-foreground">{r.venue}</p>
                </div>
              );
})}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

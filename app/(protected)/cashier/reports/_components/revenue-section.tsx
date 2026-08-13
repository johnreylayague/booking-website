'use client';

import { Card, CardContent } from '@/components/ui/card';
import type { RevenueSummary } from '@/data/report-dto';
import { Eyebrow, Figure, money } from './report-primitives';

function Tile({
  label,
  value,
  caption,
  share,
  accent,
}: {
  label: string;
  value: string;
  caption: string;
  share?: number;
  accent?: string;
}) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-3 px-5 py-5">
        <Eyebrow>{label}</Eyebrow>
        <Figure className="text-3xl font-semibold leading-none">{value}</Figure>
        <div className="space-y-2">
          {share !== undefined && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.min(Math.max(share, 0), 100)}%`,
                  backgroundColor: accent,
                }}
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground">{caption}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function RevenueSection({ summary }: { summary: RevenueSummary }) {
  const total = summary.total || 0;
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);
  const avg = summary.count > 0 ? total / summary.count : 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile
        label="Total revenue"
        value={money(total)}
        caption={`${summary.count} booking${summary.count === 1 ? '' : 's'} in range`}
      />
      <Tile
        label="Online"
        value={money(summary.online)}
        caption={`${pct(summary.online).toFixed(1)}% of revenue · app and website`}
        share={pct(summary.online)}
        accent="var(--chart-1)"
      />
      <Tile
        label="Walk-in"
        value={money(summary.walkin)}
        caption={`${pct(summary.walkin).toFixed(1)}% of revenue · POS terminal`}
        share={pct(summary.walkin)}
        accent="var(--chart-2)"
      />
      <Tile
        label="Average booking"
        value={money(avg)}
        caption="Revenue divided by bookings"
      />
    </section>
  );
}

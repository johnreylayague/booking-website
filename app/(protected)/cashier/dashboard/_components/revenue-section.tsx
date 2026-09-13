'use client';

import type { RevenueSummary } from '@/data/report-dto';
import { Tile } from './tile';
import { formatPeso } from '@/utils/date-format';

export function RevenueSection({ summary }: { summary: RevenueSummary }) {
  const total = summary.total || 0;
  const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);
  const avg = summary.count > 0 ? total / summary.count : 0;

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile
        label="Total revenue"
        value={formatPeso(total)}
        caption={`${summary.count} booking${summary.count === 1 ? '' : 's'} in range`}
        color="amber"
      />
      <Tile
        label="Online"
        value={formatPeso(summary.online)}
        caption={`${pct(summary.online).toFixed(1)}% of revenue · app and website`}
        share={pct(summary.online)}
        color="blue"
      />
      <Tile
        label="Walk-in"
        value={formatPeso(summary.walkin)}
        caption={`${pct(summary.walkin).toFixed(1)}% of revenue · POS terminal`}
        share={pct(summary.walkin)}
        color="grass"
      />
      <Tile
        label="Average booking"
        value={formatPeso(avg)}
        caption="Revenue divided by bookings"
        color="oxblood"
      />
    </section>
  );
}

'use client';

import { Card, CardContent } from '@/components/ui/card';
import type { RevenueSummary } from '@/data/report-dto';
import { cn } from '@/lib/utils';

function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'font-syne text-[10px] font-semibold uppercase tracking-[0.2em]',
        className ?? 'text-muted-foreground'
      )}
    >
      {children}
    </span>
  );
}

function Figure({
  children,
  className,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={cn('font-mono tabular-nums tracking-tight', className)}
      style={style}
    >
      {children}
    </span>
  );
}
import { money } from '../_lib/report-formatters';

// Color appears ONLY on the figure values and the share bars that
// measure them. Tile chrome (borders, eyebrows, background) stays
// neutral so the numbers carry the visual weight.
type MeasureColor = 'amber' | 'blue' | 'grass' | 'oxblood';

const MEASURE: Record<MeasureColor, string> = {
  amber: 'var(--chalk-amber)',
  blue: 'var(--scoreboard-blue)',
  grass: 'var(--court-grass)',
  oxblood: 'var(--oxblood)',
};

function Tile({
  label,
  value,
  caption,
  share,
  color,
}: {
  label: string;
  value: string;
  caption: string;
  share?: number;
  color: MeasureColor;
}) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-3 px-5 py-5">
        <Eyebrow>{label}</Eyebrow>
        <Figure
          className="text-3xl font-bold leading-none"
          style={{ color: MEASURE[color] }}
        >
          {value}
        </Figure>
        <div className="space-y-2">
          {share !== undefined && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/10">
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.min(Math.max(share, 0), 100)}%`,
                  backgroundColor: MEASURE[color],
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
        color="amber"
      />
      <Tile
        label="Online"
        value={money(summary.online)}
        caption={`${pct(summary.online).toFixed(1)}% of revenue · app and website`}
        share={pct(summary.online)}
        color="blue"
      />
      <Tile
        label="Walk-in"
        value={money(summary.walkin)}
        caption={`${pct(summary.walkin).toFixed(1)}% of revenue · POS terminal`}
        share={pct(summary.walkin)}
        color="grass"
      />
      <Tile
        label="Average booking"
        value={money(avg)}
        caption="Revenue divided by bookings"
        color="oxblood"
      />
    </section>
  );
}

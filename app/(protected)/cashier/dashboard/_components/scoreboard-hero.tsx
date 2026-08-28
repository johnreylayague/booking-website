'use client';

import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { Eyebrow } from './eyebrow';
import { Figure } from './figure';
import { money } from '../_lib/report-formatters';
import { TIME_ZONE } from '@/constants/timezone';

interface ScoreboardHeroProps {
  from: string;
  to: string;
  total: number;
  count: number;
}

export function ScoreboardHero({
  from,
  to,
  total,
  count,
}: ScoreboardHeroProps) {
  const fmt = (d: string) => format(new TZDate(d, TIME_ZONE), 'MMM d');
  const sameYear =
    new TZDate(from, TIME_ZONE).getFullYear() ===
    new TZDate(to, TIME_ZONE).getFullYear();
  const lastLabel = format(
    new TZDate(to, TIME_ZONE),
    sameYear ? 'MMM d' : 'MMM d, yyyy'
  );
  return (
    <div className="rounded-lg border bg-card">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-6 py-6">
        <div className="space-y-1.5">
          <Eyebrow>Period</Eyebrow>
          <Figure className="text-2xl font-bold tracking-tight text-foreground">
            {fmt(from)}
            <span className="mx-2 text-muted-foreground">→</span>
            {lastLabel}
          </Figure>
          <p className="font-syne text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {count} booking{count === 1 ? '' : 's'} in range
          </p>
        </div>
        <div className="space-y-1.5 text-right">
          <Eyebrow>Collected</Eyebrow>
          {/* The total-revenue figure is the only color in the hero —
              the rest of the chrome stays neutral. */}
          <Figure
            className="text-4xl font-bold leading-none"
            style={{ color: 'var(--chalk-amber)' }}
          >
            {money(total, 0)}
          </Figure>
          <p className="font-syne text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            total revenue
          </p>
        </div>
      </div>
    </div>
  );
}

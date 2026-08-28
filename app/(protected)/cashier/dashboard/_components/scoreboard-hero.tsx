'use client';

import { format, parseISO } from 'date-fns';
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
  const fmt = (d: string) => format(parseISO(d), 'MMM d');
  const sameYear = parseISO(from).getFullYear() === parseISO(to).getFullYear();
  const lastLabel = format(parseISO(to), sameYear ? 'MMM d' : 'MMM d, yyyy');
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

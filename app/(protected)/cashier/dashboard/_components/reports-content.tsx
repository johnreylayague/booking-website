'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  RevenueSummary,
  OnlineVsWalkinRow,
  PaymentMethodRow,
  CourtUtilizationRow,
  DailySalesRow,
} from '@/data/report-dto';
import { ReportsDateRange } from './reports-date-range';
import { Eyebrow, Figure, money } from './report-primitives';
import { format, parseISO } from 'date-fns';

function PanelSkeleton() {
  return <Skeleton className="h-64 w-full rounded-xl" />;
}

const RevenueSection = dynamic(
  () => import('./revenue-section').then((m) => m.RevenueSection),
  { ssr: false, loading: () => <Skeleton className="h-32 w-full rounded-xl" /> }
);
const OnlineVsWalkinSection = dynamic(
  () =>
    import('./online-vs-walkin-section').then((m) => m.OnlineVsWalkinSection),
  { ssr: false, loading: () => <PanelSkeleton /> }
);
const PaymentMethodsSection = dynamic(
  () =>
    import('./payment-methods-section').then((m) => m.PaymentMethodsSection),
  { ssr: false, loading: () => <PanelSkeleton /> }
);
const CourtUtilizationSection = dynamic(
  () =>
    import('./court-utilization-section').then(
      (m) => m.CourtUtilizationSection
    ),
  { ssr: false, loading: () => <PanelSkeleton /> }
);
const DailySalesSection = dynamic(
  () =>
    import('./daily-monthly-sales-section').then((m) => m.DailySalesSection),
  { ssr: false, loading: () => <PanelSkeleton /> }
);

interface ReportsContentProps {
  from: string;
  to: string;
  revenue: RevenueSummary;
  onlineVsWalkin: OnlineVsWalkinRow[];
  paymentMethods: PaymentMethodRow[];
  courtUtilization: CourtUtilizationRow[];
  dailySales: DailySalesRow[];
}

function ScoreboardHero({
  from,
  to,
  total,
  count,
}: {
  from: string;
  to: string;
  total: number;
  count: number;
}) {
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

export function ReportsContent({
  from,
  to,
  revenue,
  onlineVsWalkin,
  paymentMethods,
  courtUtilization,
  dailySales,
}: ReportsContentProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-baseline justify-between gap-4">
        <div className="space-y-1">
          <Eyebrow>Dashboard</Eyebrow>
          <h1 className="font-syne text-3xl font-bold tracking-tight">
            Sales &amp; court performance
          </h1>
        </div>
        <p className="hidden text-xs text-muted-foreground sm:block">
          Pick a date range to scope the metrics below
        </p>
      </header>

      <ReportsDateRange from={from} to={to} />

      <ScoreboardHero
        from={from}
        to={to}
        total={revenue.total}
        count={revenue.count}
      />

      <RevenueSection summary={revenue} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <OnlineVsWalkinSection rows={onlineVsWalkin} />
        <PaymentMethodsSection rows={paymentMethods} />
      </div>

      <DailySalesSection rows={dailySales} />

      <CourtUtilizationSection rows={courtUtilization} />
    </div>
  );
}

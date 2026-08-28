'use client';

import type {
  RevenueSummary,
  OnlineVsWalkinRow,
  PaymentMethodRow,
  CourtUtilizationRow,
  DailySalesRow,
} from '@/data/report-dto';
import { RevenueSection } from './revenue-section';
import { OnlineVsWalkinSection } from './online-vs-walkin-section';
import { PaymentMethodsSection } from './payment-methods-section';
import { CourtUtilizationSection } from './court-utilization-section';
import { DailySalesSection } from './daily-monthly-sales-section';
import { ReportsDateRange } from './reports-date-range';
import { ScoreboardHero } from './scoreboard-hero';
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

interface ReportsContentProps {
  from: string;
  to: string;
  revenue: RevenueSummary;
  onlineVsWalkin: OnlineVsWalkinRow[];
  paymentMethods: PaymentMethodRow[];
  courtUtilization: CourtUtilizationRow[];
  dailySales: DailySalesRow[];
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

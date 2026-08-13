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

function PanelSkeleton() {
  return <Skeleton className="h-64 w-full rounded-xl" />;
}

const RevenueSection = dynamic(
  () => import('./revenue-section').then((m) => m.RevenueSection),
  { ssr: false, loading: () => <Skeleton className="h-32 w-full rounded-xl" /> }
);
const OnlineVsWalkinSection = dynamic(
  () => import('./online-vs-walkin-section').then((m) => m.OnlineVsWalkinSection),
  { ssr: false, loading: () => <PanelSkeleton /> }
);
const PaymentMethodsSection = dynamic(
  () => import('./payment-methods-section').then((m) => m.PaymentMethodsSection),
  { ssr: false, loading: () => <PanelSkeleton /> }
);
const CourtUtilizationSection = dynamic(
  () => import('./court-utilization-section').then((m) => m.CourtUtilizationSection),
  { ssr: false, loading: () => <PanelSkeleton /> }
);
const DailySalesSection = dynamic(
  () => import('./daily-monthly-sales-section').then((m) => m.DailySalesSection),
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
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">
          Sales and court performance for the selected range
        </p>
      </header>

      <ReportsDateRange from={from} to={to} />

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

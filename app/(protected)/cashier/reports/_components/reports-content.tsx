'use client';

import dynamic from 'next/dynamic';
import type { RevenueSummary, OnlineVsWalkinRow, PaymentMethodRow, CourtUtilizationRow, DailySalesRow } from '@/data/report-dto';
import { ReportsDateRange } from './reports-date-range';

const RevenueSection = dynamic(
  () => import('./revenue-section').then((m) => m.RevenueSection),
  { ssr: false }
);
const OnlineVsWalkinSection = dynamic(
  () => import('./online-vs-walkin-section').then((m) => m.OnlineVsWalkinSection),
  { ssr: false }
);
const PaymentMethodsSection = dynamic(
  () => import('./payment-methods-section').then((m) => m.PaymentMethodsSection),
  { ssr: false }
);
const CourtUtilizationSection = dynamic(
  () => import('./court-utilization-section').then((m) => m.CourtUtilizationSection),
  { ssr: false }
);
const DailySalesSection = dynamic(
  () => import('./daily-monthly-sales-section').then((m) => m.DailySalesSection),
  { ssr: false }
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

export function ReportsContent({ from, to, revenue, onlineVsWalkin, paymentMethods, courtUtilization, dailySales }: ReportsContentProps) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-muted-foreground">
          Sales and performance overview
        </p>
      </div>

      <ReportsDateRange from={from} to={to} />

      <RevenueSection summary={revenue} />
      <OnlineVsWalkinSection rows={onlineVsWalkin} />
      <PaymentMethodsSection rows={paymentMethods} />
      <CourtUtilizationSection rows={courtUtilization} />
      <DailySalesSection rows={dailySales} />
    </div>
  );
}

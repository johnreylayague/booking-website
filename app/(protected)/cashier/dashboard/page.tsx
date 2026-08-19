import { redirect } from 'next/navigation';
import { getReportOverviewAction } from '@/actions/report-actions';
import { TIME_ZONE_OFFSET_MINUTES } from '@/constants/timezone';
import { ReportsContent } from './_components/reports-content';

// Venue-local "today" — the server runs in UTC but the venue is PHT (UTC+8),
// so without shifting we'd report yesterday's date during PHT morning hours.
function venueToday(): Date {
  return new Date(Date.now() + TIME_ZONE_OFFSET_MINUTES * 60 * 1000);
}

// Default span: today minus 1 calendar month → today, in venue local time.
// Uses setMonth so month-end overflow is handled by Date (Mar 31 → Feb 28/29).
function defaultFrom(): string {
  const d = venueToday();
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().split('T')[0];
}
function defaultTo(): string {
  return venueToday().toISOString().split('T')[0];
}

interface PageProps {
  searchParams: Promise<{ from?: string; to?: string }>;
}

export default async function CashierReportsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const from = params.from ?? defaultFrom();
  const to = params.to ?? defaultTo();

  if (from > to) {
    redirect(`/cashier/dashboard?from=${defaultFrom()}&to=${defaultTo()}`);
  }

  const result = await getReportOverviewAction({ from, to });

  if (result.type !== 'success') {
    return (
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
        <p className="text-sm font-medium">Reports could not be loaded</p>
        <p className="text-sm text-muted-foreground">
          Refresh the page, or pick a different date range.
        </p>
      </div>
    );
  }

  const { data } = result;

  return (
    <ReportsContent
      from={from}
      to={to}
      revenue={data.revenue}
      onlineVsWalkin={data.onlineVsWalkin}
      paymentMethods={data.paymentMethods}
      courtUtilization={data.courtUtilization}
      dailySales={data.dailySales}
    />
  );
}

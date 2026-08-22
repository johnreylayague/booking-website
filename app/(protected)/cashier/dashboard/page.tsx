import { redirect } from 'next/navigation';
import { getReportOverview } from '@/services/report-service';
import { ActionResult } from '@/utils/action-result';
import { defaultFrom, defaultTo } from './_lib/date-range';
import { ReportsContent } from './_components/reports-content';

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

  const result = await getReportOverview(from, to);

  if ('type' in result) {
    // RequirePermissionResult — unauthorized or forbidden
    const message =
      'type' in result && result.type === ActionResult.FORBIDDEN
        ? 'You do not have permission to view reports.'
        : 'Reports could not be loaded.';
    return (
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 rounded-lg border border-dashed p-12 text-center">
        <p className="text-sm font-medium">{message}</p>
        <p className="text-sm text-muted-foreground">
          Refresh the page, or pick a different date range.
        </p>
      </div>
    );
  }

  return (
    <ReportsContent
      from={from}
      to={to}
      revenue={result.revenue}
      onlineVsWalkin={result.onlineVsWalkin}
      paymentMethods={result.paymentMethods}
      courtUtilization={result.courtUtilization}
      dailySales={result.dailySales}
    />
  );
}

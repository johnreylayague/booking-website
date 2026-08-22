import { redirect } from 'next/navigation';
import { getReportOverviewAction } from '@/actions/report-actions';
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

  const result = await getReportOverviewAction({ from, to });

  if (result.type !== ActionResult.SUCCESS) {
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

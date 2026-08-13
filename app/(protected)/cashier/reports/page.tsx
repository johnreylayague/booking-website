import { redirect } from 'next/navigation';
import { getReportOverviewAction } from '@/actions/report-actions';
import { ReportsContent } from './_components/reports-content';

const DEFAULT_RANGE_DAYS = 30;

function defaultFrom(): string {
  const d = new Date();
  d.setDate(d.getDate() - DEFAULT_RANGE_DAYS);
  return d.toISOString().split('T')[0];
}
function defaultTo(): string {
  return new Date().toISOString().split('T')[0];
}

interface PageProps {
  searchParams: Promise<{ from?: string; to?: string }>;
}

export default async function CashierReportsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const from = params.from ?? defaultFrom();
  const to = params.to ?? defaultTo();

  if (from > to) {
    redirect(`/cashier/reports?from=${defaultFrom()}&to=${defaultTo()}`);
  }

  const result = await getReportOverviewAction({ from, to });

  if (result.type !== 'success') {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Unable to load reports. Please try again.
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

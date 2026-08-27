import { redirect } from 'next/navigation';
import {
  getReportOverview,
  type ReportOverviewResult,
} from '@/services/report-service';
import { ActionResult } from '@/utils/action-result';
import { defaultFrom, defaultTo } from './_lib/date-range';
import { ReportsContent } from './_components/reports-content';
import { ReportsError } from './_components/reports-error';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { LOGIN_ROUTES } from '@/constants/routes';

const CASHIER_LOGIN_HREF = LOGIN_ROUTES['/cashier'];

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

  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={CASHIER_LOGIN_HREF} />;
  }

  if (result.type === ActionResult.FORBIDDEN) {
    return (
      <ReportsError message="You do not have permission to view reports." />
    );
  }

  if (result.type === ActionResult.UNEXPECTED) {
    return <ReportsError message={result.message} />;
  }

  // At this point TypeScript can't narrow further: both
  // RequirePermissionResult and ReportOverviewResult have
  // type === ActionResult.SUCCESS with { data, message }.
  // After the guards above, result is the success case.
  const data = (result as ReportOverviewResult).data;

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

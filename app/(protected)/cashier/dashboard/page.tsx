import { redirect } from 'next/navigation';
import { getReportOverview } from '@/services/report-service';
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

  if ('type' in result) {
    if (result.type === ActionResult.UNAUTHORIZED) {
      return <SessionExpired loginHref={CASHIER_LOGIN_HREF} />;
    }
    const message =
      result.type === ActionResult.FORBIDDEN
        ? 'You do not have permission to view reports.'
        : 'Reports could not be loaded.';
    return <ReportsError message={message} />;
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

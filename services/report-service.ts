'server-only';

import { requirePermission } from './permission-service';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import {
  aggregateRevenueByRange,
  aggregateOnlineVsWalkin,
  aggregateRevenueByPaymentMethod,
  aggregateCourtUtilization,
  aggregateDailySales,
  type RevenueSummary,
  type OnlineVsWalkinRow,
  type PaymentMethodRow,
  type CourtUtilizationRow,
  type DailySalesRow,
} from '@/data/report-dto';

export interface ReportOverview {
  revenue: RevenueSummary;
  onlineVsWalkin: OnlineVsWalkinRow[];
  paymentMethods: PaymentMethodRow[];
  courtUtilization: CourtUtilizationRow[];
  dailySales: DailySalesRow[];
}

/**
 * Fetch all report data for a date range.
 * Requires reports.view permission.
 */
export async function getReportOverview(
  from: string,
  to: string
): Promise<ReportOverview> {
  await requirePermission(PERMISSIONS.REPORTS_VIEW);

  const [revenue, onlineVsWalkin, paymentMethods, courtUtilization, dailySales] =
    await Promise.all([
      aggregateRevenueByRange(from, to),
      aggregateOnlineVsWalkin(from, to),
      aggregateRevenueByPaymentMethod(from, to),
      aggregateCourtUtilization(from, to),
      aggregateDailySales(from, to),
    ]);

  return { revenue, onlineVsWalkin, paymentMethods, courtUtilization, dailySales };
}

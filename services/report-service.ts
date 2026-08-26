'server-only';
import {
  requirePermission,
  type RequirePermissionResult,
} from './permission-service';
import { ActionResult, type SuccessResult } from '@/utils/action-result';
import { PERMISSIONS } from '@/constants/permissions';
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

export type ReportOverviewResult = SuccessResult<ReportOverview>;

/**
 * Fetch all report data for a date range.
 * Requires reports.view permission.
 */
export async function getReportOverview(
  from: string,
  to: string
): Promise<ReportOverviewResult | RequirePermissionResult> {
  try {
    const result = await requirePermission(PERMISSIONS.REPORTS_VIEW);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }

    const [
      revenue,
      onlineVsWalkin,
      paymentMethods,
      courtUtilization,
      dailySales,
    ] = await Promise.all([
      aggregateRevenueByRange(from, to),
      aggregateOnlineVsWalkin(from, to),
      aggregateRevenueByPaymentMethod(from, to),
      aggregateCourtUtilization(from, to),
      aggregateDailySales(from, to),
    ]);

    return {
      type: ActionResult.SUCCESS,
      data: {
        revenue,
        onlineVsWalkin,
        paymentMethods,
        courtUtilization,
        dailySales,
      },
      message: 'Report overview loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

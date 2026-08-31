'server-only';
import { requirePermission } from './permission-service';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';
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

/**
 * Result union returned by `getReportOverview`. Single SUCCESS branch so
 * consumers narrow on `type === ActionResult.SUCCESS` and read `data`
 * without casts.
 */
export type ReportOverviewResult =
  | SuccessResult<ReportOverview>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/**
 * Fetch all report data for a date range.
 * Requires reports.view permission.
 */
export async function getReportOverview(
  from: string,
  to: string
): Promise<ReportOverviewResult> {
  // ── SIMULATION MODE ──
  // Uncomment ONE return below to force a specific branch and verify the
  // page's error UI without faking a session/permission. Leave all three
  // commented to use the real `getReportOverview` flow.

  // [1] UNAUTHORIZED — session expired
  // return {
  //   type: ActionResult.UNAUTHORIZED,
  //   data: null,
  //   message: 'Simulated session expired.',
  // };

  // [2] FORBIDDEN — missing reports.view
  // return {
  //   type: ActionResult.FORBIDDEN,
  //   data: null,
  //   message: 'Simulated missing permission.',
  // };

  // [3] UNEXPECTED — generic failure
  // return {
  //   type: ActionResult.UNEXPECTED,
  //   data: null,
  //   message: 'Simulated unexpected error from getReportOverview.',
  // };

  const perm = await requirePermission(PERMISSIONS.REPORTS_VIEW);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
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

'use server';

import { getReportOverview } from '@/services/report-service';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import type { ReportOverview } from '@/services/report-service';

export type ReportActionState =
  | { type: typeof ActionResult.SUCCESS; data: ReportOverview }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getReportOverviewAction(params: {
  from: string;
  to: string;
}): Promise<ReportActionState> {
  try {
    const result = await getReportOverview(params.from, params.to);
    if ('type' in result) {
      if (result.type === ActionResult.UNAUTHORIZED) {
        return { type: ActionResult.UNAUTHORIZED, message: result.message };
      }
      if (result.type === ActionResult.FORBIDDEN) {
        return { type: ActionResult.FORBIDDEN, message: result.message };
      }
      // `RequirePermissionResult.SUCCESS` shouldn't occur — parent layout already authenticated.
      return {
        type: ActionResult.UNEXPECTED,
        message: 'An error occurred. Please try again.',
      };
    }
    return { type: ActionResult.SUCCESS, data: result };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Session expired. Please sign in again.' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: "You don't have access to reports." };
    }
    console.error('getReportOverviewAction failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }
}

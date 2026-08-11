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
    const data = await getReportOverview(params.from, params.to);
    return { type: ActionResult.SUCCESS, data };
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

// lib/actions/admin-actions.ts
'use server';

import { getAdminDashboardData } from '@/services/booking-service';
import type { DashboardDataDTO } from '@/types/booking';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

type ReadAdminDashboardResult =
  | SuccessResult<DashboardDataDTO>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getAdminDashboardDataAction(): Promise<ReadAdminDashboardResult> {
  const result = await getAdminDashboardData();
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return {
    type: ActionResult.SUCCESS,
    data: result.data,
    message: result.message,
  };
}

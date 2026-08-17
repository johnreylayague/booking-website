// lib/actions/admin-actions.ts
'use server';

import { getAdminDashboardData } from '@/services/booking-service';
import { DashboardDataDTO } from '@/lib/dto/booking';
import { requireAuth } from '@/actions/auth-actions';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';

/** Discriminated union result — mirrors the server-action-client-flow.md pattern. */
export type AdminDashboardFormState =
  | { type: typeof ActionResult.SUCCESS; data: DashboardDataDTO }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminDashboardDataAction(): Promise<AdminDashboardFormState> {
  await requireAuth();
  try {
    const result = await getAdminDashboardData();
    // `DashboardDataDTO` has no `type` field; use `in` to discriminate against `RequirePermissionResult`.
    if ('type' in result) {
      if (result.type === ActionResult.UNAUTHORIZED) {
        return { type: ActionResult.UNAUTHORIZED, message: result.message };
      }
      if (result.type === ActionResult.FORBIDDEN) {
        return { type: ActionResult.FORBIDDEN, message: result.message };
      }
      // `RequirePermissionResult.SUCCESS` should not occur here — parent layout already authenticated.
      // Cast: inner requirePermission is redundant once the layout gate passed; narrowing exhausts
      // the union to a leftover SUCCESS branch that does not carry the dashboard payload.
    }
    return { type: ActionResult.SUCCESS, data: result as DashboardDataDTO };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Session expired. Please sign in again.' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: "You don't have access to this page." };
    }
    console.error('Failed to fetch admin dashboard data:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}
import 'server-only';

import { CashierTodaySnapshot, getCashierTodaySnapshot } from '@/data/cashier-booking-dto';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ActionResult } from '@/lib/utils/action-result';

export type GetPosTodaySnapshotResult =
  | { type: typeof ActionResult.SUCCESS; data: CashierTodaySnapshot; message: string }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

/**
 * Returns the cashier POS snapshot for today in PHT.
 * Requires CASHIER_ACCESS permission.
 */
export async function getPosTodaySnapshot(): Promise<GetPosTodaySnapshotResult> {
  const permResult = await requirePermission(PERMISSIONS.CASHIER_ACCESS);
  if (permResult.type !== ActionResult.SUCCESS) {
    return permResult;
  }
  try {
    const snapshot = await getCashierTodaySnapshot();
    return {
      type: ActionResult.SUCCESS,
      data: snapshot,
      message: 'POS snapshot loaded.',
    };
  } catch (err) {
    return {
      type: ActionResult.UNEXPECTED,
      message: err instanceof Error ? err.message : 'Failed to load POS snapshot',
    };
  }
}

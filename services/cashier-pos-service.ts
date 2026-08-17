import 'server-only';

import { CashierTodaySnapshot, getCashierTodaySnapshot } from '@/data/cashier-booking-dto';
import { requirePermission, type RequirePermissionResult } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import { QueryError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';

/**
 * Returns the cashier POS snapshot for today in PHT.
 * Requires CASHIER_ACCESS permission.
 */
export async function getPosTodaySnapshot(): Promise<CashierTodaySnapshot | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.CASHIER_ACCESS);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  try {
    return await getCashierTodaySnapshot();
  } catch (err) {
    throw new QueryError(
      err instanceof Error ? err.message : 'Failed to load POS snapshot'
    );
  }
}

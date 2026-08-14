import 'server-only';

import { CashierTodaySnapshot, getCashierTodaySnapshot } from '@/data/cashier-booking-dto';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/lib/auth/permissions-seed';
import { QueryError } from '@/lib/errors';

/**
 * Returns the cashier POS snapshot for today in PHT.
 * Requires CASHIER_ACCESS permission.
 */
export async function getPosTodaySnapshot(): Promise<CashierTodaySnapshot> {
  try {
    await requirePermission(PERMISSIONS.CASHIER_ACCESS);
    return await getCashierTodaySnapshot();
  } catch (err) {
    throw new QueryError(
      err instanceof Error ? err.message : 'Failed to load POS snapshot'
    );
  }
}

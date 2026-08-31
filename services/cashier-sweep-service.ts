import 'server-only';

import {
  sweepExpiredBookings,
  type SweepResult,
} from '@/data/cashier-sweep-dto';
import { requirePermission } from '@/services/permission-service';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';
import { PERMISSIONS } from '@/constants/permissions';

/**
 * Result union for `sweepExpiredBookingsToNoShow` — follows the standard
 * service-layer pattern of (Success | Unauthorized | Forbidden | Unexpected).
 */
export type SweepResultResult =
  | SuccessResult<SweepResult>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

/**
 * Runs the expired-booking sweep — marks confirmed bookings past their end time
 * as NO_SHOW, and expired completed bookings as COMPLETED.
 *
 * Requires `bookings.update` permission. Errors during the sweep are returned
 * as `UnexpectedResult` rather than being swallowed, so callers that care
 * about the result can act on it. The call site in `booking-service.ts`
 * still swallows these errors at the page level — this function itself follows
 * the standard service pattern.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<SweepResultResult> {
  const perm = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const result = await sweepExpiredBookings();
    const total = result.sweptToCompleted + result.sweptToNoShow;
    if (total > 0) {
      console.info(
        `[cashier.sweep] Marked ${result.sweptToNoShow} as NO_SHOW, ${result.sweptToCompleted} as COMPLETED`
      );
    }
    return {
      type: ActionResult.SUCCESS,
      data: result,
      message: 'Sweep completed.',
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

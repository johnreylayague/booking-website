import 'server-only';
import {
  sweepExpiredBookings,
  type SweepResult,
} from '@/data/cashier-sweep-dto';

/**
 * Service layer: delegates sweep to data layer.
 * Owns error handling and logging; data layer handles DB access.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<SweepResult> {
  try {
    const result = await sweepExpiredBookings();
    const total = result.sweptToCompleted + result.sweptToNoShow;
    if (total > 0) {
      console.info(
        `[cashier.sweep] Marked ${result.sweptToNoShow} as NO_SHOW, ${result.sweptToCompleted} as COMPLETED`
      );
    }
    return result;
  } catch (error) {
    console.error('[cashier.sweep] Sweep failed:', error);
    return { sweptToNoShow: 0, sweptToCompleted: 0 };
  }
}

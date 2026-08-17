'use server';

import { getPosTodaySnapshot } from '@/services/cashier-pos-service';
import { CashierTodaySnapshot } from '@/data/cashier-booking-dto';
import { ActionResult } from '@/lib/utils/action-result';

export async function fetchPosTodaySnapshot(): Promise<CashierTodaySnapshot> {
  const result = await getPosTodaySnapshot();
  if ('type' in result) {
    if (result.type === ActionResult.SUCCESS) {
      // Parent layout already authenticated; SUCCESS branch shouldn't reach here.
      throw new Error('Unreachable: inner permission check returned SUCCESS');
    }
    throw new Error(result.message);
  }
  return result;
}

'use server';

import { getPosTodaySnapshot } from '@/services/cashier-pos-service';
import { ActionResult } from '@/lib/utils/action-result';

export async function fetchPosTodaySnapshot() {
  const result = await getPosTodaySnapshot();
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  throw new Error(result.message);
}

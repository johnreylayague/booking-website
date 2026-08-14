'use server';

import { getPosTodaySnapshot } from '@/services/cashier-pos-service';
import { CashierTodaySnapshot } from '@/data/cashier-booking-dto';

export async function fetchPosTodaySnapshot(): Promise<CashierTodaySnapshot> {
  return await getPosTodaySnapshot();
}

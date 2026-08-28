import { isISODate } from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';
import { parseCashierFilterParams } from '@/app/(protected)/cashier/revenue/_lib/revenue-params';

export function validateCashierIsoDate(value: string): boolean {
  return isISODate(value);
}

export function parseCashierFilterParamsFromRecord(
  sp: Record<string, string | undefined>
) {
  return parseCashierFilterParams(sp);
}

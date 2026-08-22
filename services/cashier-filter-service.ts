import { isISODate } from '@/data/cashier-filters';
import { parseCashierFilterParams } from '@/data/revenue-params';

export function validateCashierIsoDate(value: string): boolean {
  return isISODate(value);
}

export function parseCashierFilterParamsFromRecord(
  sp: Record<string, string | undefined>
) {
  return parseCashierFilterParams(sp);
}

import 'server-only';
import { prisma } from '@/lib/prisma';
import { ensureOperatingHoursInvariant } from '@/data/operating-hours-invariant';
import {
  getOperatingHoursGroupedByCourt,
  findOperatingHoursWithCourtUuid,
  replaceOperatingHoursSlots,
} from '@/data/availability-dto';
import type { OperatingHoursByCourtDTO } from '@/data/availability-dto';
import { ActionResult } from '@/utils/action-result';

export interface AdminOperatingHoursPageData {
  grouped: OperatingHoursByCourtDTO[];
  filtered: OperatingHoursByCourtDTO[];
}

export type GetAdminOperatingHoursPageDataResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: AdminOperatingHoursPageData;
      message: string;
    }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminOperatingHoursPageData(
  search: string
): Promise<GetAdminOperatingHoursPageDataResult> {
  try {
    // Ensure invariant rows exist before querying
    await ensureOperatingHoursInvariant(prisma);
    const grouped = await getOperatingHoursGroupedByCourt();
    const filtered = search
      ? grouped.filter((c) => c.courtName.toLowerCase().includes(search))
      : grouped;
    return {
      type: ActionResult.SUCCESS,
      data: { grouped, filtered },
      message: 'Operating hours loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message: `getAdminOperatingHoursPageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Write-side — option B (service function). Action wraps in try/catch.
 */
export async function replaceOperatingHoursSlotsForAdmin(input: {
  operatingHoursId: number;
  hours: number[];
  closed: boolean;
}) {
  return replaceOperatingHoursSlots(input);
}

/**
 * Read-side — option A (plain re-export).
 */
export { findOperatingHoursWithCourtUuid };

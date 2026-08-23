// lib/actions/availability-actions.ts
'use server';

import {
  getCourtsForAdmin,
  getBlockedSlotsForAdmin,
  createBlockedSlot,
  deleteBlockedSlot,
} from '@/services/availability-service';
import type { CourtDTO, BlockedSlotDTO } from '@/types/availability';
import { requireAuth } from '@/actions/auth-actions';
import { ActionResult } from '@/utils/action-result';

export async function getCourtsAction(): Promise<
  { ok: true; data: CourtDTO[] } | { ok: false; error: string }
> {
  try {
    await requireAuth();
    const courts = await getCourtsForAdmin();
    if ('type' in courts) {
      if (courts.type === ActionResult.SUCCESS) {
        return { ok: false, error: 'Unexpected permission state.' };
      }
      return { ok: false, error: courts.message };
    }
    return { ok: true, data: courts };
  } catch (error) {
    return { ok: false, error: 'Failed to load courts. Please try again.' };
  }
}

export async function getBlockedSlotsAction(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  await requireAuth();
  try {
    const result = await getBlockedSlotsForAdmin(courtId, dateStr);
    if ('type' in result) {
      if (result.type === ActionResult.SUCCESS) {
        // Parent layout already authenticated; SUCCESS branch shouldn't reach here.
        return [];
      }
      console.error(
        '[getBlockedSlotsAction] Permission denied:',
        result.message
      );
      return [];
    }
    return result;
  } catch (error) {
    console.error('Failed to fetch blocked slots:', error);
    return [];
  }
}

export async function toggleBlockedSlotAction(
  courtId: number,
  dateStr: string,
  timeStr: string,
  isBlocked: boolean
): Promise<
  | { type: typeof ActionResult.SUCCESS }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string }
> {
  try {
    await requireAuth();
    if (isBlocked) {
      await createBlockedSlot(courtId, dateStr, timeStr);
    } else {
      await deleteBlockedSlot(courtId, dateStr, timeStr);
    }
    return { type: ActionResult.SUCCESS };
  } catch (error) {
    console.error('Failed to toggle blocked slot:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

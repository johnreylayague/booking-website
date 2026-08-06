// lib/actions/availability-actions.ts
'use server';

import {
  getCourtsForAdmin,
  getBlockedSlotsForAdmin,
  createBlockedSlot,
  deleteBlockedSlot,
} from '@/services/availability-service';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';
import { requireAuth } from '@/actions/auth-actions';
import { ForbiddenError } from '@/lib/errors';

/**
 * Discriminated result for read actions. Lets callers distinguish
 * "empty list" (real data shape) from "request failed" (silent failure).
 */
export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export async function getCourtsAction(): Promise<ActionResult<CourtDTO[]>> {
  await requireAuth();
  try {
    const courts = await getCourtsForAdmin();
    return { ok: true, data: courts };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      console.error('[getCourtsAction] ForbiddenError:', error.message);
      return {
        ok: false,
        error: 'You do not have permission to view courts.',
      };
    }
    console.error('[getCourtsAction] Unexpected error:', error);
    return { ok: false, error: 'Failed to load courts. Please try again.' };
  }
}

export async function getBlockedSlotsAction(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  await requireAuth();
  try {
    return await getBlockedSlotsForAdmin(courtId, dateStr);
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
): Promise<void> {
  await requireAuth();
  try {
    if (isBlocked) {
      await createBlockedSlot(courtId, dateStr, timeStr);
    } else {
      await deleteBlockedSlot(courtId, dateStr, timeStr);
    }
  } catch (error) {
    console.error('Failed to toggle blocked slot:', error);
    throw error;
  }
}
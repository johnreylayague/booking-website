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
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';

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
    if ('type' in courts) {
      if (courts.type === ActionResult.SUCCESS) {
        // Parent layout already authenticated; SUCCESS branch shouldn't reach here.
        return { ok: false, error: 'You do not have permission to view courts.' };
      }
      console.error('[getCourtsAction] Permission denied:', courts.message);
      return { ok: false, error: courts.message };
    }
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
    const result = await getBlockedSlotsForAdmin(courtId, dateStr);
    if ('type' in result) {
      if (result.type === ActionResult.SUCCESS) {
        // Parent layout already authenticated; SUCCESS branch shouldn't reach here.
        return [];
      }
      console.error('[getBlockedSlotsAction] Permission denied:', result.message);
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
): Promise<{ type: typeof ActionResult.SUCCESS } | { type: typeof ActionResult.FORBIDDEN; message: string } | { type: typeof ActionResult.UNAUTHORIZED; message: string } | { type: typeof ActionResult.UNEXPECTED; message: string }> {
  try {
    await requireAuth();
    if (isBlocked) {
      await createBlockedSlot(courtId, dateStr, timeStr);
    } else {
      await deleteBlockedSlot(courtId, dateStr, timeStr);
    }
    return { type: ActionResult.SUCCESS };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Session expired. Please sign in again.' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: 'You do not have permission to manage availability.' };
    }
    console.error('Failed to toggle blocked slot:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }
}
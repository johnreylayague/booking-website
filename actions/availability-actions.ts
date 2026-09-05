// lib/actions/availability-actions.ts
'use server';

import {
  getCourtsForAdmin,
  getBlockedSlotsForAdmin,
  createBlockedSlot,
  deleteBlockedSlot,
} from '@/services/availability-service';
import type { CourtDTO, BlockedSlotDTO } from '@/types/availability';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

// Read-only actions: no VALIDATION branch — inputs are server-side primitives.
type ReadCourtsResult =
  | SuccessResult<CourtDTO[]>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

type ReadBlockedSlotsResult =
  | SuccessResult<BlockedSlotDTO[]>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function getCourtsAction(): Promise<ReadCourtsResult> {
  const result = await getCourtsForAdmin();
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return {
    type: ActionResult.SUCCESS,
    data: result.data,
    message: result.message,
  };
}

export async function getBlockedSlotsAction(
  courtId: number,
  dateStr: string
): Promise<ReadBlockedSlotsResult> {
  const result = await getBlockedSlotsForAdmin(courtId, dateStr);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return {
    type: ActionResult.SUCCESS,
    data: result.data,
    message: result.message,
  };
}

export async function toggleBlockedSlotAction(
  courtId: number,
  dateStr: string,
  timeStr: string,
  isBlocked: boolean
): Promise<
  SuccessResult<null> | ForbiddenResult | UnauthorizedResult | UnexpectedResult
> {
  try {
    if (isBlocked) {
      await createBlockedSlot(courtId, dateStr, timeStr);
    } else {
      await deleteBlockedSlot(courtId, dateStr, timeStr);
    }
    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: isBlocked ? 'Slot blocked.' : 'Slot unblocked.',
    };
  } catch (error) {
    console.error('Failed to toggle blocked slot:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

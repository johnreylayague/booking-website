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

type ToggleBlockedSlotResult =
  SuccessResult<null> | UnauthorizedResult | ForbiddenResult | UnexpectedResult;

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
): Promise<ToggleBlockedSlotResult> {
  const result = isBlocked
    ? await createBlockedSlot(courtId, dateStr, timeStr)
    : await deleteBlockedSlot(courtId, dateStr, timeStr);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return {
    type: ActionResult.SUCCESS,
    data: null,
    message: isBlocked ? 'Slot blocked.' : 'Slot unblocked.',
  };
}

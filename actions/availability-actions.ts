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
  try {
    await requireAuth();
    const courts = await getCourtsForAdmin();
    if ('type' in courts) {
      // Service returned a non-SUCCESS branch — map each to its canonical branch.
      if (courts.type === ActionResult.UNAUTHORIZED) {
        return {
          type: ActionResult.UNAUTHORIZED,
          data: null,
          message: courts.message,
        };
      }
      if (courts.type === ActionResult.FORBIDDEN) {
        return {
          type: ActionResult.FORBIDDEN,
          data: null,
          message: courts.message,
        };
      }
      // SUCCESS branch from the service permission gate is unreachable here
      // (success returns the array), so any other shape maps to UNEXPECTED.
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Unexpected response from availability service.',
      };
    }
    return {
      type: ActionResult.SUCCESS,
      data: courts,
      message: 'Courts loaded.',
    };
  } catch (error) {
    console.error('getCourtsAction failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Failed to load courts. Please try again.',
    };
  }
}

export async function getBlockedSlotsAction(
  courtId: number,
  dateStr: string
): Promise<ReadBlockedSlotsResult> {
  await requireAuth();
  try {
    const result = await getBlockedSlotsForAdmin(courtId, dateStr);
    if ('type' in result) {
      if (result.type === ActionResult.UNAUTHORIZED) {
        return {
          type: ActionResult.UNAUTHORIZED,
          data: null,
          message: result.message,
        };
      }
      if (result.type === ActionResult.FORBIDDEN) {
        return {
          type: ActionResult.FORBIDDEN,
          data: null,
          message: result.message,
        };
      }
      // SUCCESS branch from the service permission gate is unreachable here
      // (success returns the array), so any other shape maps to UNEXPECTED.
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Unexpected response from availability service.',
      };
    }
    return {
      type: ActionResult.SUCCESS,
      data: result,
      message: 'Blocked slots loaded.',
    };
  } catch (error) {
    console.error('getBlockedSlotsAction failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Failed to load blocked slots. Please try again.',
    };
  }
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
    await requireAuth();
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

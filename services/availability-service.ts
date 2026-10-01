import 'server-only';

import { parseLocalDate, parseTimeOfDay } from '@/utils/dto-helpers';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  createBlockedSlotRecord,
  deleteBlockedSlotRecord,
  findAllCourts,
  findBlockedSlotsForCourtOnDate,
} from '@/data/availability-dto';
import type { CourtDTO, BlockedSlotDTO } from '@/types/availability';

/**
 * Availability service — auth layer.
 *
 * The DTO (`data/availability-dto.ts`) is the data-transfer layer: its
 * functions return typed DTOs (and accept string input for mutations,
 * parsing internally). This service adds `requirePermission(...)` and
 * delegates.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Read use-cases (one-liner: auth + delegate)
// ─────────────────────────────────────────────────────────────────────────────

/** Admin: list all courts with their venue name. */
export async function getCourtsForAdmin(): Promise<
  | SuccessResult<CourtDTO[]>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult
> {
  try {
    const perm = await requirePermission(PERMISSIONS.AVAILABILITY_VIEW);
    if (perm.type !== ActionResult.SUCCESS) {
      return perm;
    }
    const courts = await findAllCourts();
    return {
      type: ActionResult.SUCCESS,
      data: courts,
      message: 'Courts loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/** Admin: list blocked slots for a court on a specific date string. */
export async function getBlockedSlotsForAdmin(
  courtId: number,
  dateStr: string
): Promise<
  | SuccessResult<BlockedSlotDTO[]>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult
> {
  try {
    const perm = await requirePermission(PERMISSIONS.AVAILABILITY_VIEW);
    if (perm.type !== ActionResult.SUCCESS) {
      return perm;
    }
    const slots = await findBlockedSlotsForCourtOnDate(courtId, dateStr);
    return {
      type: ActionResult.SUCCESS,
      data: slots,
      message: 'Blocked slots loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Write use-cases (one-liner: auth + delegate)
// ─────────────────────────────────────────────────────────────────────────────

/** Admin: create a blocked slot for a court on a specific date + time. */
export async function createBlockedSlot(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<
  SuccessResult<null> | UnauthorizedResult | ForbiddenResult | UnexpectedResult
> {
  try {
    const result = await requirePermission(PERMISSIONS.AVAILABILITY_UPDATE);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }
    await createBlockedSlotRecord({
      courtId,
      date: parseLocalDate(dateStr),
      time: parseTimeOfDay(timeStr),
    });
    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: 'Slot blocked.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/** Admin: delete a blocked slot for a court on a specific date + time. */
export async function deleteBlockedSlot(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<
  SuccessResult<null> | UnauthorizedResult | ForbiddenResult | UnexpectedResult
> {
  try {
    const result = await requirePermission(PERMISSIONS.AVAILABILITY_UPDATE);
    if (result.type !== ActionResult.SUCCESS) {
      return result;
    }
    await deleteBlockedSlotRecord({
      courtId,
      date: parseLocalDate(dateStr),
      time: parseTimeOfDay(timeStr),
    });
    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: 'Slot unblocked.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

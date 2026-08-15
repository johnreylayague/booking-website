import 'server-only';

import { parseLocalDate, parseTimeOfDay } from '@/data/dto-helpers';
import { requirePermission } from '@/services/permission-service';
import { PERMISSIONS } from '@/constants/permissions';
import {
  createBlockedSlotRecord,
  deleteBlockedSlotRecord,
  findAllCourts,
  findBlockedSlotsForCourtOnDate,
} from '@/data/availability-dto';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';

/**
 * Availability service — auth layer.
 *
 * The DTO (`data/availability-dto.ts`) is the data-transfer layer: its
 * functions return typed DTOs (and accept string input for mutations,
 * parsing internally). This service adds `requirePermission(...)` and
 * delegates.
 *
 * Permission keys. Keep these in sync with `auth_permission.key`.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Read use-cases (one-liner: auth + delegate)
// ─────────────────────────────────────────────────────────────────────────────

/** Admin: list all courts with their venue name. */
export async function getCourtsForAdmin(): Promise<CourtDTO[]> {
  await requirePermission(PERMISSIONS.AVAILABILITY_ALL);
  return findAllCourts();
}

/** Admin: list blocked slots for a court on a specific date string. */
export async function getBlockedSlotsForAdmin(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  await requirePermission(PERMISSIONS.AVAILABILITY_ALL);
  return findBlockedSlotsForCourtOnDate(courtId, dateStr);
}

// ─────────────────────────────────────────────────────────────────────────────
// Write use-cases (one-liner: auth + delegate)
// ─────────────────────────────────────────────────────────────────────────────

/** Admin: create a blocked slot for a court on a specific date + time. */
export async function createBlockedSlot(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requirePermission(PERMISSIONS.AVAILABILITY_ALL);
  await createBlockedSlotRecord({
    courtId,
    date: parseLocalDate(dateStr),
    time: parseTimeOfDay(timeStr),
  });
}

/** Admin: delete a blocked slot for a court on a specific date + time. */
export async function deleteBlockedSlot(
  courtId: number,
  dateStr: string,
  timeStr: string
): Promise<void> {
  await requirePermission(PERMISSIONS.AVAILABILITY_ALL);
  await deleteBlockedSlotRecord({
    courtId,
    date: parseLocalDate(dateStr),
    time: parseTimeOfDay(timeStr),
  });
}

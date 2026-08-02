import 'server-only';

import { parseLocalDate, parseTimeOfDay } from '@/data/dto-helpers';
import { requirePermission } from '@/services/permission-service';
import {
  createBlockedSlotRecord,
  deleteBlockedSlotRecord,
  findAllCourts,
  findBlockedSlotsForCourtOnDate,
} from '@/data/availability-dto';
import type { PermissionString } from '@/lib/auth/permissions-seed';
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
const AVAILABILITY_KEYS = {
  admin: 'availability.*' as PermissionString,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Read use-cases (one-liner: auth + delegate)
// ─────────────────────────────────────────────────────────────────────────────

/** Admin: list all courts with their venue name. */
export async function getCourtsForAdmin(): Promise<CourtDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
  return findAllCourts();
}

/** Admin: list blocked slots for a court on a specific date string. */
export async function getBlockedSlotsForAdmin(
  courtId: number,
  dateStr: string
): Promise<BlockedSlotDTO[]> {
  await requirePermission(AVAILABILITY_KEYS.admin);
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
  await requirePermission(AVAILABILITY_KEYS.admin);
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
  await requirePermission(AVAILABILITY_KEYS.admin);
  await deleteBlockedSlotRecord({
    courtId,
    date: parseLocalDate(dateStr),
    time: parseTimeOfDay(timeStr),
  });
}

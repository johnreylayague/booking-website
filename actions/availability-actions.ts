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

export async function getCourtsAction(): Promise<CourtDTO[]> {
  await requireAuth();
  try {
    return await getCourtsForAdmin();
  } catch (error) {
    console.error('Failed to fetch courts:', error);
    return [];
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
// lib/actions/availability-actions.ts
'use server';

import {
  getCourtsDTO,
  getBlockedSlotsDTO,
  createBlockedSlotDTO,
  deleteBlockedSlotDTO,
} from '@/data/availability-dto';
import type { CourtDTO, BlockedSlotDTO } from '@/lib/dto/availability';
import { requireAuth } from '@/lib/actions/auth-actions';

export async function getCourtsAction(): Promise<CourtDTO[]> {
  await requireAuth();
  try {
    return await getCourtsDTO();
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
    return await getBlockedSlotsDTO(courtId, dateStr);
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
      await createBlockedSlotDTO(courtId, dateStr, timeStr);
    } else {
      await deleteBlockedSlotDTO(courtId, dateStr, timeStr);
    }
  } catch (error) {
    console.error('Failed to toggle blocked slot:', error);
    throw error;
  }
}

// lib/actions/admin-bookings-actions.ts
'use server';

import { getAdminBookingsPage } from '@/services/booking-service';
import type { AdminBookingDetailDTO } from '@/lib/dto/booking';
import { requireAuth } from '@/actions/auth-actions';
import { ActionResult } from '@/lib/utils/action-result';

export async function getAdminBookingsAction(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  await requireAuth();
  try {
    const result = await getAdminBookingsPage(params);
    if ('type' in result) {
      if (result.type === ActionResult.SUCCESS) {
        // Parent layout already authenticated; SUCCESS branch shouldn't reach here.
        return { items: [], total: 0, totalPages: 0 };
      }
      console.error('Failed to fetch admin bookings:', result.message);
      return { items: [], total: 0, totalPages: 0 };
    }
    return result;
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}

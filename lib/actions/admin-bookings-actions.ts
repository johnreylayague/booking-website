// lib/actions/admin-bookings-actions.ts
'use server';

import { getAdminBookingsDTO } from '@/data/booking-dto';
import type { AdminBookingDetailDTO } from '@/lib/dto/booking';

export async function getAdminBookingsAction(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  try {
    return await getAdminBookingsDTO(params);
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}

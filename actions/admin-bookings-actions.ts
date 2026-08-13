// lib/actions/admin-bookings-actions.ts
'use server';

import { getAdminBookingsPage } from '@/services/booking-service';
import type { AdminBookingDetailDTO } from '@/lib/dto/booking';
import { requireAuth } from '@/actions/auth-actions';

export async function getAdminBookingsAction(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  await requireAuth();
  try {
    return await getAdminBookingsPage(params);
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}

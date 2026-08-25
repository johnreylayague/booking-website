// lib/actions/admin-bookings-actions.ts
'use server';

import { getAdminBookingsPage } from '@/services/booking-service';
import type { AdminBookingDetailDTO } from '@/types/booking';
import { ActionResult } from '@/utils/action-result';

export async function getAdminBookingsAction(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{
  items: AdminBookingDetailDTO[];
  total: number;
  totalPages: number;
}> {
  const result = await getAdminBookingsPage(params);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch admin bookings:', result.message);
  return { items: [], total: 0, totalPages: 0 };
}

// lib/actions/admin-bookings-actions.ts
'use server';

import { getAdminBookingsDTO } from '@/data/booking-dto';
import type { AdminBookingDetailDTO } from '@/lib/dto/booking';

export async function getAdminBookingsAction(): Promise<AdminBookingDetailDTO[]> {
  try {
    return await getAdminBookingsDTO();
  } catch (error) {
    console.error('Failed to fetch admin bookings:', error);
    return [];
  }
}

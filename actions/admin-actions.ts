// lib/actions/admin-actions.ts
'use server';

import { getAdminDashboardData } from '@/services/booking-service';
import { DashboardDataDTO } from '@/lib/dto/booking';
import { requireAuth } from '@/actions/auth-actions';

export async function getAdminDashboardDataAction(): Promise<DashboardDataDTO> {
  await requireAuth();
  try {
    return await getAdminDashboardData();
  } catch (error) {
    console.error('Failed to fetch admin dashboard data:', error);
    return {
      todaysBookings: 0,
      todaysRevenue: 0,
      totalCourts: 0,
      upcomingBookings: 0,
      recentBookings: [],
    };
  }
}

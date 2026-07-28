// lib/actions/admin-actions.ts
'use server';

import { getAdminDashboardData } from '@/data/booking-dto';
import { DashboardDataDTO } from '@/lib/dto/booking';

export async function getAdminDashboardDataAction(): Promise<DashboardDataDTO> {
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

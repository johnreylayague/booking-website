// lib/actions/admin-actions.ts
'use server';

import { getDashboardData } from '@/lib/queries/booking';
import { DashboardDataDTO } from '@/lib/dto/booking';

export async function getAdminDashboardData(): Promise<DashboardDataDTO> {
  try {
    return await getDashboardData();
  } catch (error) {
    console.error('Failed to fetch admin dashboard data:', error);
    // Return empty data on error so page still renders
    return {
      todaysBookings: 0,
      todaysRevenue: 0,
      totalCourts: 0,
      upcomingBookings: 0,
      recentBookings: [],
    };
  }
}

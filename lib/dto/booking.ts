export type BookingStatusDTO = 'upcoming' | 'completed' | 'cancelled' | 'refunded';

export interface AdminBookingDTO {
  id: string;
  referenceNumber: string;
  courtName: string;
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  total: number;
  status: BookingStatusDTO;
}

export interface DashboardDataDTO {
  todaysBookings: number;
  todaysRevenue: number;
  totalCourts: number;
  upcomingBookings: number;
  recentBookings: AdminBookingDTO[];
}

export type BookingStatusDTO = 'upcoming' | 'pending' | 'completed' | 'cancelled' | 'refunded';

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

export interface AdminBookingDetailDTO {
  id: string;
  referenceNumber: string;
  userName: string;
  userPhone: string | null;
  courtName: string;
  courtVenue: string;
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatusDTO;
  createdAt: string; // ISO string for formatting in UI
}

export interface DashboardDataDTO {
  todaysBookings: number;
  todaysRevenue: number;
  totalCourts: number;
  upcomingBookings: number;
  recentBookings: AdminBookingDTO[];
}

/**
 * Result of `data/booking-dto.ts:findOperatingHoursForDay`.
 * Internal building block for the slot-availability computation —
 * consumed only by `services/booking-service.ts:getAvailableSlotsForDate`.
 * Kept as `Date` (matches the Prisma row) because the service reads
 * `.getHours()` directly; converting to strings would force a re-parse.
 */
export interface OperatingHoursDTO {
  closed: boolean;
  openTime: Date;
  closeTime: Date;
}

/**
 * Result of `data/booking-dto.ts:findConfirmedBookingsForCourtDate`.
 * The DTO selects only `startTime` + `endTime` from `prisma.booking`
 * (slot-overlap detection doesn't need court/user/status).
 */
export interface ConfirmedBookingSlotDTO {
  startTime: Date;
  endTime: Date;
}

/**
 * Result of `data/booking-dto.ts:findBlockedSlotsForCourt`.
 * Returns all blocked slots for a court; the service filters to the
 * requested date in code. Named `BlockedTimeDTO` (not `BlockedSlotDTO`)
 * to avoid colliding with `lib/dto/availability.ts:BlockedSlotDTO`,
 * which has a wider shape (id, courtId, reason).
 */
export interface BlockedTimeDTO {
  date: Date;
  time: Date;
}

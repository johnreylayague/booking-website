import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { CustomerBookingDTO } from '@/data/booking-dto';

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
  hours: number[]; // configured hours for the day, sorted asc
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

/**
 * Venue timezone offset from UTC, in minutes.
 * PHT = UTC+8 → 480 minutes.
 * Used to construct the inclusive [date 00:00, date+1 00:00) bounds
 * for date-filter queries and for the startAt / endAt ISO computation.
 */
export const VENUE_TZ_OFFSET_MINUTES = 8 * 60;

/**
 * UI-level row status. Mirrors BookingStatus 1:1 except for `upcoming`,
 * which is a derived state (status === CONFIRMED && startAt > now).
 * Stored as BookingStatus.CONFIRMED in the DB; resolved at the DTO layer.
 */
export type CashierRowStatus = BookingStatus | 'upcoming';

/** How the customer arrived — derived from profile.user + profile.group.slug. */
export type CashierChannel = 'online' | 'walkin';

/**
 * One row of the cashier bookings table.
 * startAt / endAt are precomputed ISO strings (UTC) so the client
 * never has to parse date + time strings itself.
 */
/**
 * A court that a customer has at least one COMPLETED booking for — used by the
 * customer dashboard to power the "Review now" CTA. Derived from
 * `data/booking-dto.ts:findCustomerPendingReviewCourts`.
 */
export interface PendingReviewCourtDTO {
  courtDbId: number;
  courtName: string;
}

/**
 * Bundle of data for the customer dashboard page: next booking summary,
 * pending review count, and the first court awaiting a review.
 *
 * Exported here so other pages / future services can reuse the shape
 * without importing from the service module.
 */
export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: PendingReviewCourtDTO | null;
  firstName: string;
  userFullName: string | null;
}

export interface CashierBookingRowDTO {
  id: string;
  referenceNumber: string;
  date: string;            // yyyy-MM-dd (venue TZ)
  startTime: string;       // HH:mm
  endTime: string;         // HH:mm
  duration: number;        // hours
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  courtName: string;
  courtVenue: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod | null;
  status: BookingStatus;
  rowStatus: CashierRowStatus;
  /** Channel the booking came through — same definition as the Channel filter. */
  channel: CashierChannel;
  checkedInAt: string | null;  // ISO UTC; null if not checked in
  startAt: string;             // ISO UTC — date+T+startTime in venue TZ
  endAt: string;               // ISO UTC — date+T+endTime in venue TZ
}

// booking — booking row, status, cashier, dashboard, and admin-DTO types

import type {
  BookingStatus,
  PaymentMethod,
} from '@/prisma/generated/prisma/enums';
import type { Prisma } from '@/prisma/generated/prisma/client';
import type { Decimal } from '@/prisma/generated/prisma/internal/prismaNamespace';

export type BookingStatusDTO =
  'upcoming' | 'pending' | 'completed' | 'cancelled' | 'refunded';

export interface AdminBookingDTO {
  uuid: string;
  referenceNumber: string;
  courtName: string;
  date: string; // yyyy-MM-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  total: number;
  status: BookingStatusDTO;
}

export interface AdminBookingDetailDTO {
  uuid: string;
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
 * to avoid colliding with the availability `BlockedSlotDTO` shape.
 */
export interface BlockedTimeDTO {
  date: Date;
  time: Date;
}

/**
 * UI-level row status. Mirrors BookingStatus 1:1 except for `upcoming`,
 * which is a derived state (status === CONFIRMED && startAt > now).
 * Stored as BookingStatus.CONFIRMED in the DB; resolved at the DTO layer.
 */
export type CashierRowStatus = BookingStatus | 'upcoming';

/** How the customer arrived — derived from profile.user + profile.group.slug. */
export type CashierChannel = 'online' | 'walkin';

/**
 * A court that a customer has at least one COMPLETED booking for — used by the
 * customer dashboard to power the "Review now" CTA.
 */
export interface PendingReviewCourtDTO {
  courtId: number;
  courtName: string;
}

export interface NextBookingData {
  nextBooking: CustomerBookingDTO | null;
  pendingReviewCount: number;
  firstCourt: PendingReviewCourtDTO | null;
  firstName: string;
  userFullName: string | null;
}

export interface CashierBookingRowDTO {
  uuid: string;
  referenceNumber: string;
  date: string; // yyyy-MM-dd (venue TZ)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  duration: number; // hours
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
  channel: CashierChannel;
  checkedInAt: string | null; // ISO UTC; null if not checked in
  startAt: string; // ISO UTC
  endAt: string; // ISO UTC
}

/**
 * Result of `data/booking-dto.ts:findBookingByRef` — the fields the
 * customer confirmation page needs to render a single booking.
 */
export interface BookingConfirmationDTO {
  referenceNumber: string;
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  total: number;
}

/**
 * Result of `data/booking-dto.ts:aggregateRevenueInRange` — only the
 * field requested is `_sum.total`.
 */
export interface BookingRevenueAggregate {
  _sum: { total: Decimal | null };
}

/** Result of `data/booking-dto.ts:createBookingRecord` — reference number only. */
export interface BookingDTO {
  referenceNumber: string;
}

export type CreateBookingInput = {
  profileId: number;
  idempotencyKey: string;
  courtId: number;
  date: Date;
  startTime: Date;
  endTime: Date;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
};

/** Per-row shape for the customer "My Bookings" page. */
export interface CustomerBookingDTO {
  uuid: string;
  referenceNumber: string;
  courtId: number; // used for review eligibility
  courtUuid: string; // used for href link to /courts/[uuid]
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  status: BookingStatus;
  createdAt: string;
}

/** Three buckets the customer "My Bookings" page renders. */
export interface CustomerBookingsByGroupDTO {
  upcoming: CustomerBookingDTO[];
  past: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
}

/** Stable counts shown to the cashier before clicking, so numbers don't shift. */
export interface CashierFilterFacets {
  channel: { online: number; walkin: number };
  status: Record<BookingStatus, number>;
  courts: { courtId: number; courtName: string; count: number }[];
}

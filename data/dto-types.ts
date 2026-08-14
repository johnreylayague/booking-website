/**
 * Central type registry for the data/ DTO layer.
 *
 * Every DTO interface returned by `data/*-dto.ts` functions lives here.
 * Components, services, and actions import from this file (or from
 * `lib/dto/<domain>.ts` for user-facing DTOs shared with non-server code).
 *
 * Conventions:
 *   - `BookingRevenueAggregate` — Prisma aggregate row shape (internal).
 *   - `ReviewDTO` — user-facing review shape.
 *   - `BookingDTO`, `BookingConfirmationDTO` — user-facing booking shapes.
 *   - `CourtDTO` — user-facing court shape (full form for the booking panel).
 */

import type { Decimal } from '@prisma/client/runtime/client';
import type { SportType } from '@/lib/types';
import type { BookingStatus } from '@/prisma/generated/prisma/enums';

/**
 * Result of `data/booking-dto.ts:aggregateRevenueInRange` — the only
 * field requested is `_sum.total`. `total` is a Prisma `Decimal` (or
 * `null` if no rows match the where clause).
 */
export interface BookingRevenueAggregate {
  _sum: { total: Decimal | null };
}

/**
 * Result of `data/review-dto.ts:getReviewsDTO` — one review per
 * `prisma.review.findMany` row, mapped to the DTO shape consumers expect.
 */
export interface ReviewDTO {
  id: string;
  courtId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface CreateReviewInput {
  courtDbId: number;
  rating: number;
  comment?: string;
}

export interface CreateReviewRecordInput {
  courtId: number;
  userId: string;
  rating: number;
  comment: string;
}

export interface CourtEligibilityDTO {
  hasPastBooking: boolean;
  alreadyReviewed: boolean;
}

export interface BookedCourtEligibilityDTO {
  bookingId: string;
  courtDbId: number;
  courtName: string;
  alreadyReviewed: boolean;
}

/**
 * Result of `data/booking-dto.ts:createBookingRecord` — only the
 * reference number is returned to the caller after a successful insert.
 */
export interface BookingDTO {
  referenceNumber: string;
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
 * Result of `data/booking-dto.ts:findCustomerBookings` — the shape the
 * customer "My Bookings" page renders per row. `status` is typed as
 * the Prisma `BookingStatus` enum (not a UI-mapped DTO) so the page
 * can filter directly against `BookingStatus.CONFIRMED` etc. without
 * any mapping.
 */
export interface CustomerBookingDTO {
  id: string;
  referenceNumber: string;
  courtDbId: number; // internal court ID (int) — used for review eligibility
  courtUuid: string; // UUID string — used for href link to /courts/[uuid]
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

/**
 * Result of `data/court-dto.ts:getCourtDTO` — the full court shape
 * the booking panel and public court page render. Lives here (not in
 * `data/court-dto.ts`) so components can import the type without
 * pulling in the DTO file's `server-only` / Prisma surface.
 */
export interface CourtDTO {
  id: string;
  uuid: string;
  courtDbId: number;
  name: string;
  sport: SportType;
  venue: string;
  venueUuid: string;
  venueDbId: number;
  sportTypeDbId: number;
  sportTypeUuid: string;
  sportTypeName: string;
  description: string;
  images: string[];
  pricePerHour: number;
  amenities: string[];
  rules: string[];
  rating: number;
  reviewCount: number;
  location: string;
  operatingHours: {
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    closed: boolean;
  }[];
  coordinates?: { lat: number; lng: number };
}

/**
 * Result of `data/venue-dto.ts:getVenueDTO` — the venue shape for admin
 * management pages.
 */
export interface VenueDTO {
  id: string;
  uuid: string;
  venueDbId: number;
  name: string;
  address: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  createdAt: string;
  updatedAt: string;
  courtCount: number;
}

/**
 * Result of `data/sport-type-dto.ts:getSportTypeDTO` — the sport type shape
 * for admin management pages.
 */
export interface SportTypeDTO {
  id: string;
  uuid: string;
  sportTypeDbId: number;
  name: string;
  description?: string;
  courtCount: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Prisma row types
//
// These are the row shapes that the `data/dto-helpers.ts` mapper functions
// accept. They're built from `Prisma.*GetPayload<{...}>` so the type tracks
// the actual query shape (which `select`/`include` is used).
// ─────────────────────────────────────────────────────────────────────────────

// (Currently no mapper helpers in dto-helpers.ts consume these — Prisma row
// type aliases would return if a new shared mapper is added.)

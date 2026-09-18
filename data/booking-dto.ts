import 'server-only';
import { prisma } from '@/lib/prisma';
import {
  BookingStatus,
  PaymentMethod,
  ProfileChannel,
} from '@/prisma/generated/prisma/enums';
import type { Prisma } from '@/prisma/generated/prisma/client';
import { Prisma as PrismaClient } from '@/prisma/generated/prisma/client';
import { Decimal } from '@prisma/client/runtime/client';
import { formatDate, formatTime } from '@/utils/dto-helpers';
import { getNextReferenceNumber } from '@/data/reference-sequence-dto';
import { formatYmdPht, nowPht } from '@/utils/date-format';
import { addDays, format, parseISO } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import type {
  AdminBookingDTO,
  AdminBookingDetailDTO,
  BookingStatusDTO,
  BlockedTimeDTO,
  CashierBookingRowDTO,
  CashierChannel,
  CashierRowStatus,
  ConfirmedBookingSlotDTO,
  OperatingHoursDTO,
  PendingReviewCourtDTO,
} from '@/types/booking';

/**
 * Booking DTO -- pure data access.
 * Every public function returns a typed DTO shape so the caller receives the
 * same shape regardless of where the data came from.
 * Function naming: find* for single-row lookups, count* for count(),
 * aggregate* for aggregate(), create* for mutations.
 */

// -- Internal building blocks ---------------------------------------------------

/**
 * Resolve a user's profile id. Every booking is FK-linked to Profile.
 * Returns `null` if no profile exists for the user — callers narrow against
 * the miss and surface a typed branch (see `NotFoundResult` in
 * `utils/action-result.ts`).
 */
export async function findProfileIdByUserId(
  userId: string
): Promise<number | null> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  return profile?.id ?? null;
}

/**
 * Find all *active* bookings (CONFIRMED, CHECKED_IN, COMPLETED) for a court
 * that overlap a given time interval on a given date.
 *
 * Standard interval overlap: (startA < endB) AND (endA > startB).
 * Uses the UTC-anchored `startTime`/`endTime` values stored as `@db.Time(0)`
 * (UTC midnight + PHT hour), matching the convention used everywhere else.
 */
export async function findOverlappingBookings(params: {
  courtId: number;
  date: Date;
  startTime: Date;
  endTime: Date;
}): Promise<{ startTime: Date; endTime: Date }[]> {
  const rows = await prisma.booking.findMany({
    where: {
      courtId: params.courtId,
      date: params.date,
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      startTime: { lt: params.endTime },
      endTime: { gt: params.startTime },
    },
    select: { startTime: true, endTime: true },
  });
  return rows;
}

// -- Public DTO-returning queries -----------------------------------------------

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

export async function findBookingByRef(
  ref: string
): Promise<BookingConfirmationDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });
  if (!row) return null;
  return {
    referenceNumber: row.referenceNumber,
    courtName: row.court.name,
    venue: row.court.location,
    date: row.date.toISOString().split('T')[0],
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    total: Number(row.total),
  };
}

export async function findRecentBookings(
  limit: number
): Promise<AdminBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: { court: { select: { name: true } } },
  });
  return rows.map((b) => ({
    uuid: b.id,
    referenceNumber: b.referenceNumber,
    courtName: b.court.name,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    total: Number(b.total),
    status: b.status.toString().toLowerCase() as BookingStatusDTO,
  }));
}

export async function findAdminBookings(params: {
  where: Prisma.BookingWhereInput;
  skip: number;
  take: number;
}): Promise<AdminBookingDetailDTO[]> {
  const rows = await prisma.booking.findMany({
    where: params.where,
    skip: params.skip,
    take: params.take,
    orderBy: { createdAt: 'desc' },
    include: {
      court: { select: { name: true, location: true } },
      profile: { select: { fullName: true, phoneNumber: true } },
    },
  });
  return rows.map((b) => ({
    uuid: b.id,
    referenceNumber: b.referenceNumber,
    userName: b.profile?.fullName ?? 'Unknown',
    userPhone: b.profile?.phoneNumber ?? null,
    courtName: b.court.name,
    courtVenue: b.court.location,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    status: b.status.toString().toLowerCase() as BookingStatusDTO,
    createdAt: b.createdAt.toISOString(),
  }));
}

// -- Primitives ---------------------------------------------------------------

export async function countBookingsInRange(
  where: Prisma.BookingWhereInput
): Promise<number> {
  return prisma.booking.count({ where });
}

/**
 * Result of `data/booking-dto.ts:aggregateRevenueInRange` — the only
 * field requested is `_sum.total`. `total` is a Prisma `Decimal` (or
 * `null` if no rows match the where clause).
 */
export interface BookingRevenueAggregate {
  _sum: { total: Decimal | null };
}

export async function aggregateRevenueInRange(
  where: Prisma.BookingWhereInput
): Promise<BookingRevenueAggregate> {
  return prisma.booking.aggregate({ where, _sum: { total: true } });
}

export async function countTotalCourts(): Promise<number> {
  return prisma.court.count();
}

export async function countAdminBookings(
  where: Prisma.BookingWhereInput
): Promise<number> {
  return prisma.booking.count({ where });
}

// -- Internal building blocks ---------------------------------------------------

export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
    include: { slots: { select: { hour: true }, orderBy: { hour: 'asc' } } },
  });
  if (!row) return null;
  const hours = row.slots.map((s) => s.hour);
  const minHour = hours[0] ?? 0;
  const maxHour = hours[hours.length - 1] ?? 0;
  const t = new Date(0); // 1970-01-01T00:00:00Z
  return {
    closed: row.closed,
    openTime: new Date(t.setUTCHours(minHour, 0, 0, 0)),
    closeTime: new Date(t.setUTCHours(maxHour + 1, 0, 0, 0)),
    hours,
  };
}

/**
 * Find all *active* bookings (CONFIRMED, CHECKED_IN, COMPLETED) for a court on a
 * given date — returns just the start/end times. Used by
 * `getAvailableSlotsForDate` to mark occupied slots as unavailable in the UI.
 *
 * Despite the historical name, this is NOT just CONFIRMED: a CHECKED_IN booking
 * still occupies the slot and must show as unavailable. Matches the cashier
 * overlap query at `actions/cashier-booking-actions.ts:240`.
 *
 * CANCELLED / REFUNDED / NO_SHOW are excluded — those slots are free again.
 */
export async function findConfirmedBookingsForCourtDate(
  courtId: number,
  date: Date
): Promise<ConfirmedBookingSlotDTO[]> {
  // Tolerate any TZ drift in stored rows: read the full PHT day using a
  // range query [date, date+24h) instead of exact equality. This catches
  // both the new UTC-midnight writes AND any legacy PHT-midnight writes
  // (date stored as previous-day 16:00:00.000Z) within the same calendar day.
  const nextDay = addDays(date, 1);
  const rows = await prisma.booking.findMany({
    where: {
      courtId,
      date: { gte: date, lt: nextDay },
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
    },
    select: { startTime: true, endTime: true },
  });
  return rows.map((row) => ({
    startTime: row.startTime,
    endTime: row.endTime,
  }));
}

export async function findBlockedSlotsForCourt(
  courtId: number
): Promise<BlockedTimeDTO[]> {
  const rows = await prisma.blockedSlot.findMany({ where: { courtId } });
  return rows.map((row) => ({ date: row.date, time: row.time }));
}

// -- Mutation ----------------------------------------------------------------

/**
 * Result of `data/booking-dto.ts:createBookingRecord` — only the
 * reference number is returned to the caller after a successful insert.
 */
export interface BookingDTO {
  referenceNumber: string;
  emailSent: boolean;
}

export async function createBookingRecord(data: {
  courtId: number;
  profileId: number;
  date: Date;
  startTime: Date;
  endTime: Date;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  idempotencyKey: string;
}): Promise<BookingDTO> {
  const booking = await prisma.booking.create({
    data: { ...data, duration: 1, status: BookingStatus.CONFIRMED },
  });
  return { referenceNumber: booking.referenceNumber, emailSent: false };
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
};

export async function createBooking(
  input: CreateBookingInput
): Promise<BookingDTO> {
  try {
    const booking = await prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });

      if (existing) {
        return existing;
      }

      const referenceNumber = await getNextReferenceNumber(tx);

      return tx.booking.create({
        data: {
          profileId: input.profileId,
          idempotencyKey: input.idempotencyKey,
          courtId: input.courtId,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          subtotal: input.subtotal,
          convenienceFee: input.convenienceFee,
          total: input.total,
          paymentMethod: input.paymentMethod,
          referenceNumber,
        },
      });
    });
    return { referenceNumber: booking.referenceNumber, emailSent: false };
  } catch (error) {
    if (
      error instanceof PrismaClient.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        return { referenceNumber: existing.referenceNumber, emailSent: false };
      }
    }
    throw error;
  }
}

/**
 * Result of `data/booking-dto.ts:findCustomerBookings` — the shape the
 * customer "My Bookings" page renders per row. `status` is typed as
 * the Prisma `BookingStatus` enum (not a UI-mapped DTO) so the page
 * can filter directly against `BookingStatus.CONFIRMED` etc. without
 * any mapping.
 */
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
  hasReviewed: boolean;
}

/**
 * Result of `findCustomerBookings` — five buckets the customer "My Bookings"
 * page renders: `upcoming` (CONFIRMED), `checkedIn` (CHECKED_IN), `completed`
 * (COMPLETED), `cancelled` (CANCELLED), `noShow` (NO_SHOW). REFUNDED is
 * intentionally excluded — refunds only flow through cashier/admin. Within
 * each bucket the original `date: 'desc'` ordering is preserved, so the
 * caller never re-sorts.
 */
export interface CustomerBookingsByGroupDTO {
  upcoming: CustomerBookingDTO[];
  checkedIn: CustomerBookingDTO[];
  completed: CustomerBookingDTO[];
  cancelled: CustomerBookingDTO[];
  noShow: CustomerBookingDTO[];
}

export async function findCustomerBookings(
  userId: string
): Promise<CustomerBookingsByGroupDTO> {
  const rows = await prisma.booking.findMany({
    where: { profile: { userId } },
    orderBy: { date: 'desc' },
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
  });
  // Batch-query reviews by bookingId to avoid N+1
  const completedRows = rows.filter(
    (b) => b.status === BookingStatus.COMPLETED
  );

  const reviewedBookingIds = new Set<string>();
  if (completedRows.length > 0) {
    const bookingIds = completedRows.map((b) => b.id);
    const reviews = await prisma.review.findMany({
      where: { bookingId: { in: bookingIds } },
      select: { bookingId: true },
    });
    for (const r of reviews) {
      if (r.bookingId) reviewedBookingIds.add(r.bookingId);
    }
  }

  const bookings = rows.map((b) => ({
    uuid: b.id,
    referenceNumber: b.referenceNumber,
    courtId: b.court.id,
    courtUuid: b.court.uuid,
    courtName: b.court.name,
    venue: b.court.location,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    hasReviewed: reviewedBookingIds.has(b.id),
  }));
  const upcoming: CustomerBookingDTO[] = [];
  const checkedIn: CustomerBookingDTO[] = [];
  const completed: CustomerBookingDTO[] = [];
  const cancelled: CustomerBookingDTO[] = [];
  const noShow: CustomerBookingDTO[] = [];
  for (const b of bookings) {
    if (b.status === BookingStatus.CONFIRMED) {
      upcoming.push(b);
    } else if (b.status === BookingStatus.CHECKED_IN) {
      checkedIn.push(b);
    } else if (b.status === BookingStatus.COMPLETED) {
      completed.push(b);
    } else if (b.status === BookingStatus.CANCELLED) {
      cancelled.push(b);
    } else if (b.status === BookingStatus.NO_SHOW) {
      noShow.push(b);
    }
  }
  return { upcoming, checkedIn, completed, cancelled, noShow };
}

/**
 * Find the next CONFIRMED booking for a customer — soonest by date, with
 * startTime as the tiebreak. Returns `null` when the customer has no
 * CONFIRMED bookings.
 *
 * Used by the customer dashboard to show the next booking card without
 * loading the full booking history.
 */
export async function findCustomerNextBooking(
  userId: string
): Promise<CustomerBookingDTO | null> {
  const row = await prisma.booking.findFirst({
    where: { profile: { userId }, status: BookingStatus.CONFIRMED },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
  });
  if (!row) return null;

  const hasReviewed = !!(await prisma.review.findFirst({
    where: { bookingId: row.id },
    select: { id: true },
  }));

  return {
    uuid: row.id,
    referenceNumber: row.referenceNumber,
    courtId: row.court.id,
    courtUuid: row.court.uuid,
    courtName: row.court.name,
    venue: row.court.location,
    date: formatDate(row.date),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    subtotal: Number(row.subtotal),
    convenienceFee: Number(row.convenienceFee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    hasReviewed,
  };
}

/**
 * Find the distinct courts a customer still owes a review for — i.e. courts
 * that have at least one COMPLETED booking whose `date + endTime` ended
 * before `now`.
 *
 * Returns one entry per court, in the order of the soonest qualifying
 * booking (date ASC, startTime ASC). This means the first entry is the
 * "soonest court to review" — the dashboard's `firstCourt`.
 *
 * The `endAt < now` check is a computed predicate over `date` + `endTime`
 * that Prisma `where` can't express cleanly, so the data layer reduces the
 * row set returned by the query. The result is already distinct and ordered
 * so the caller never has to filter, sort, or group.
 */
export async function findCustomerPendingReviewCourts(
  userId: string,
  now: Date
): Promise<PendingReviewCourtDTO[]> {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) return [];

  const rows = await prisma.booking.findMany({
    where: { profile: { userId }, status: BookingStatus.COMPLETED },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    select: {
      id: true,
      date: true,
      endTime: true,
      court: { select: { id: true, name: true } },
      review: { select: { id: true } },
    },
  });

  // Build set of already-reviewed bookingIds for this user
  const reviewedBookingIds = new Set(
    rows.filter((b) => b.review != null).map((b) => b.id)
  );

  const seen = new Map<
    number,
    { courtId: number; courtName: string; bookingId: string }
  >();
  for (const b of rows) {
    const endAt = new Date(b.date + 'T' + b.endTime);
    if (Number.isNaN(endAt.getTime()) || endAt >= now) continue;
    // Court qualifies if at least one of its bookings is unreviewed
    if (!seen.has(b.court.id) && !reviewedBookingIds.has(b.id)) {
      seen.set(b.court.id, {
        courtId: b.court.id,
        courtName: b.court.name,
        bookingId: b.id,
      });
    }
  }
  return Array.from(seen.values());
}

/**
 * Find CONFIRMED bookings whose play window has already ended (past date, or
 * today's date with endTime < now). Uses PHT for all date/time comparisons.
 * Used by the bookings page to auto-flip expired bookings to NO_SHOW.
 *
 * Single-pass: Prisma combines "past date" OR "today with endTime before
 * now" into one query. Strings (not TZDate) keep Prisma from truncating
 * them to UTC DATE — which was the bug in the prior two-leg version.
 */
export async function findExpiredConfirmedBookingsByUserId(
  userId: string
): Promise<{ id: string }[]> {
  // Inline PHT helpers — local so this function is self-contained.
  const todayYmd = format(TZDate.tz(TIME_ZONE), 'yyyy-MM-dd');
  const nowPhtTime = format(TZDate.tz(TIME_ZONE), 'HH:mm:ss');
  // Pass a JS Date at UTC midnight of today so Prisma truncates to today's
  // UTC DATE (matches the existing "today in PHT" for most of the day).
  const todayDate = parseISO(`${todayYmd}T00:00:00Z`);
  // For TIME columns, MySQL only uses the time-of-day from a DateTime.
  // Combine a fake date (1970-01-01) with the current PHT time so Prisma
  // serializes a valid ISO-8601 DateTime that compares correctly against
  // the stored `endTime`.
  const nowTimeDate = parseISO(`1970-01-01T${nowPhtTime}Z`);

  const result = await prisma.booking.findMany({
    where: {
      status: BookingStatus.CONFIRMED,
      profile: { userId },
      OR: [
        { date: { lt: todayDate } },
        {
          AND: [{ date: todayDate }, { endTime: { lt: nowTimeDate } }],
        },
      ],
    },
    select: { id: true },
  });

  return result;
}

export async function findCustomerBookingByRef(
  referenceNumber: string,
  userId: string
): Promise<CustomerBookingDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { referenceNumber },
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
  });
  if (!row || row.profile?.userId !== userId) return null;

  const hasReviewed = !!(await prisma.review.findFirst({
    where: { bookingId: row.id },
    select: { id: true },
  }));

  return {
    uuid: row.id,
    referenceNumber: row.referenceNumber,
    courtId: row.court.id,
    courtUuid: row.court.uuid,
    courtName: row.court.name,
    venue: row.court.location,
    date: formatDate(row.date),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    subtotal: Number(row.subtotal),
    convenienceFee: Number(row.convenienceFee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    hasReviewed,
  };
}

/** Look up a booking by its Prisma id (not referenceNumber). Used by review-service. */
export async function findCustomerBookingById(
  bookingId: string,
  userId: string
): Promise<CustomerBookingDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      court: { select: { id: true, uuid: true, name: true, location: true } },
      profile: { select: { userId: true } },
    },
  });
  if (!row || row.profile?.userId !== userId) return null;

  const hasReviewed = !!(await prisma.review.findFirst({
    where: { bookingId: row.id },
    select: { id: true },
  }));

  return {
    uuid: row.id,
    referenceNumber: row.referenceNumber,
    courtId: row.court.id,
    courtUuid: row.court.uuid,
    courtName: row.court.name,
    venue: row.court.location,
    date: formatDate(row.date),
    startTime: formatTime(row.startTime),
    endTime: formatTime(row.endTime),
    subtotal: Number(row.subtotal),
    convenienceFee: Number(row.convenienceFee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    hasReviewed,
  };
}

export async function updateBookingStatus(
  referenceNumber: string,
  userId: string,
  nextStatus: BookingStatus
): Promise<CustomerBookingDTO> {
  const existing = await prisma.booking.findUnique({
    where: { referenceNumber },
    include: { profile: { select: { userId: true } } },
  });
  if (!existing || existing.profile?.userId !== userId) {
    throw new Error(
      'Booking ' + referenceNumber + ' not found or access denied'
    );
  }
  await prisma.booking.update({
    where: { referenceNumber },
    data: { status: nextStatus },
  });
  const updated = await findCustomerBookingByRef(referenceNumber, userId);
  if (!updated) {
    throw new Error('Booking ' + referenceNumber + ' not found after update');
  }
  return updated;
}

// -- Cashier Booking List ----------------------------------------------------

interface Decimalish {
  toNumber: () => number;
}

function buildStartAt(date: string, time: string): Date {
  return new Date(date + 'T' + time + ':00+08:00');
}

export function toRowStatus(
  status: BookingStatus,
  startAt: Date
): CashierRowStatus {
  if (status === BookingStatus.CONFIRMED && startAt > nowPht()) {
    return 'upcoming';
  }
  return status as CashierRowStatus;
}

function toCashierRowDTO(b: {
  id: string;
  referenceNumber: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  duration: number;
  status: BookingStatus;
  checkedInAt: Date | null;
  court: { name: string; location: string };
  profile: {
    fullName: string;
    phoneNumber: string | null;
    user: { email: string } | null;
    channel: ProfileChannel | null;
  } | null;
  subtotal: Decimalish;
  convenienceFee: Decimalish;
  total: Decimalish;
  paymentMethod: PaymentMethod | null;
}): CashierBookingRowDTO {
  const dateYmd = formatYmdPht(b.date);
  const startHHmm = formatTime(b.startTime);
  const endHHmm = formatTime(b.endTime);
  const startAt = buildStartAt(dateYmd, startHHmm);
  const endAt = buildStartAt(dateYmd, endHHmm);
  const [startH] = startHHmm.split(':').map(Number);
  const [endH] = endHHmm.split(':').map(Number);
  const derivedDuration = (endH - startH + 24) % 24 || 24;
  // Channel mirrors the Channel filter and reports — same definition everywhere:
  // online iff the profile has channel ONLINE (user signed up); walk-in otherwise.
  const channel: CashierChannel =
    b.profile?.channel === ProfileChannel.ONLINE ? 'online' : 'walkin';
  return {
    uuid: b.id,
    referenceNumber: b.referenceNumber,
    date: dateYmd,
    startTime: startHHmm,
    endTime: endHHmm,
    duration: derivedDuration,
    customerName: b.profile?.fullName ?? 'Unknown',
    customerPhone: b.profile?.phoneNumber ?? null,
    customerEmail: b.profile?.user?.email ?? null,
    courtName: b.court.name,
    courtVenue: b.court.location,
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    paymentMethod: b.paymentMethod,
    status: b.status,
    rowStatus: toRowStatus(b.status, startAt),
    channel,
    checkedInAt: b.checkedInAt?.toISOString() ?? null,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
  };
}

// Build the date filter for cashier booking queries. Accepts one of:
//   - `date`           → that single calendar day only (legacy cashier-bookings path)
//   - `dateFrom` only  → from `dateFrom` onwards (cashier-bookings "upcoming" tab)
//   - `dateFrom`+`dateTo` → inclusive [from, to] day range (cashier-revenue)
// In all cases the bound is on stored `date` (UTC-midnight DateTime). PHT day
// shifts are explicit via the `+T00:00:00.000Z` literal — never trust the
// host TZ.
function cashierDateWhere(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
}): Prisma.BookingWhereInput['date'] {
  if (params.dateFrom) {
    const fromDate = new Date(params.dateFrom + 'T00:00:00.000Z');
    if (params.dateTo) {
      // Exclusive upper bound at start of (to+1) so the to-day is included.
      const toExclusive = addDays(
        new Date(params.dateTo + 'T00:00:00.000Z'),
        1
      );
      return { gte: fromDate, lt: toExclusive };
    }
    return { gte: fromDate };
  }
  const dayStart = new Date(params.date + 'T00:00:00.000Z');
  const dayEnd = addDays(dayStart, 1);
  return { gte: dayStart, lt: dayEnd };
}

export async function findCashierBookingsForDate(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  statuses: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
  skip: number;
  take: number;
}): Promise<CashierBookingRowDTO[]> {
  const dateFilter = { date: cashierDateWhere(params) };
  const statusFilter =
    params.statuses.length > 0 ? { status: { in: params.statuses } } : {};
  const channelFilter =
    params.channel === 'online'
      ? { profile: { userId: { not: null }, group: { slug: 'customers' } } }
      : params.channel === 'walkin'
        ? { profile: { userId: null, group: { slug: 'walkins' } } }
        : {};
  const courtFilter =
    params.courtIds && params.courtIds.length > 0
      ? { courtId: { in: params.courtIds } }
      : {};
  const searchFilter = params.search
    ? {
        OR: [
          { referenceNumber: { contains: params.search } },
          { profile: { fullName: { contains: params.search } } },
          { profile: { phoneNumber: { contains: params.search } } },
          { profile: { user: { email: { contains: params.search } } } },
        ],
      }
    : {};
  const rows = await prisma.booking.findMany({
    where: {
      ...dateFilter,
      ...statusFilter,
      ...channelFilter,
      ...courtFilter,
      ...searchFilter,
    },
    skip: params.skip,
    take: params.take,
    orderBy: [{ startTime: 'asc' }, { createdAt: 'desc' }],
    include: {
      court: { select: { id: true, name: true, location: true } },
      profile: {
        select: {
          fullName: true,
          phoneNumber: true,
          user: { select: { email: true } },
          channel: true,
        },
      },
    },
  });
  return rows.map(toCashierRowDTO);
}

export async function countCashierBookingsForDate(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
  statuses: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
}): Promise<number> {
  const dateFilter = { date: cashierDateWhere(params) };
  const statusFilter =
    params.statuses.length > 0 ? { status: { in: params.statuses } } : {};
  const channelFilter =
    params.channel === 'online'
      ? { profile: { userId: { not: null }, group: { slug: 'customers' } } }
      : params.channel === 'walkin'
        ? { profile: { userId: null, group: { slug: 'walkins' } } }
        : {};
  const courtFilter =
    params.courtIds && params.courtIds.length > 0
      ? { courtId: { in: params.courtIds } }
      : {};
  const searchFilter = params.search
    ? {
        OR: [
          { referenceNumber: { contains: params.search } },
          { profile: { fullName: { contains: params.search } } },
          { profile: { phoneNumber: { contains: params.search } } },
          { profile: { user: { email: { contains: params.search } } } },
        ],
      }
    : {};
  return prisma.booking.count({
    where: {
      ...dateFilter,
      ...statusFilter,
      ...channelFilter,
      ...courtFilter,
      ...searchFilter,
    },
  });
}

/**
 * Count CONFIRMED bookings on/after venue-local today that fall OUTSIDE the
 * given [dateFrom, dateTo] window. Used by the cashier Upcoming tab to surface
 * a "you have N bookings just outside this range" banner — e.g. an Online
 * booking made just now for a date further out than the current window ends.
 *
 * Status filter matches the upcoming-tab row filter (CONFIRMED only) so the
 * banner doesn't nag about bookings that have already been handled or no-
 * showed.
 */
export async function countOutOfRangeUpcomingBookings(params: {
  today: string; // yyyy-MM-dd, venue-local
  dateFrom: string; // current window start (inclusive)
  dateTo: string; // current window end (inclusive in URL; DTO appends +1d)
}): Promise<number> {
  const fromStart = new Date(params.dateFrom + 'T00:00:00.000Z');
  const toExclusive = addDays(new Date(params.dateTo + 'T00:00:00.000Z'), 1);
  const todayStart = new Date(params.today + 'T00:00:00.000Z');
  return prisma.booking.count({
    where: {
      status: BookingStatus.CONFIRMED,
      date: { gte: todayStart },
      // Anything on/after today that's NOT in [dateFrom, dateTo+1d).
      // Two-range OR mirrors "before window" + "after window". The top-level
      // date gte still applies, so each OR branch is implicitly bounded on
      // the lower side.
      OR: [{ date: { lt: fromStart } }, { date: { gte: toExclusive } }],
    },
  });
}

/**
 * Faceted counts for the cashier filter strip. Given the BASE date range
 * (already resolved by the tab — today or upcoming), this returns the
 * distribution of matching bookings across CHANNEL, STATUS, and COURT.
 *
 * "Base" means the date + tab filter, but NOT the user's selected
 * CHANNEL/STATUS/COURT filters — so a cashier can see "Online (12), Walk-in (3)"
 * before clicking, and the numbers stay stable as they toggle.
 */
export interface CashierFilterFacets {
  channel: { online: number; walkin: number };
  status: Record<BookingStatus, number>;
  courts: { courtId: number; courtName: string; count: number }[];
}

export async function countCashierFilterFacets(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  statuses: BookingStatus[];
}): Promise<CashierFilterFacets> {
  const baseWhere = (() => {
    const dateFilter = { date: cashierDateWhere(params) };
    const statusFilter =
      params.statuses.length > 0 ? { status: { in: params.statuses } } : {};
    return { ...dateFilter, ...statusFilter };
  })();

  const [onlineCount, walkinCount, statusGroups, courtGroups] =
    await Promise.all([
      prisma.booking.count({
        where: {
          ...baseWhere,
          profile: { channel: ProfileChannel.ONLINE },
        },
      }),
      prisma.booking.count({
        where: {
          ...baseWhere,
          profile: { channel: ProfileChannel.WALKIN },
        },
      }),
      prisma.booking.groupBy({
        by: ['status'],
        where: baseWhere,
        _count: { _all: true },
      }),
      prisma.booking.groupBy({
        by: ['courtId'],
        where: baseWhere,
        _count: { _all: true },
        // Stable order — keep the same sort regardless of which filters
        // are active so court pills don't reshuffle when the user picks one.
      }),
    ]);

  const courtIds = courtGroups.map((g) => g.courtId);
  const courts =
    courtIds.length > 0
      ? await prisma.court.findMany({
          where: { id: { in: courtIds } },
          select: { id: true, name: true },
        })
      : [];
  const courtNameById = new Map(courts.map((c) => [c.id, c.name]));

  const statusMap: Record<BookingStatus, number> = {
    CONFIRMED: 0,
    CANCELLED: 0,
    COMPLETED: 0,
    REFUNDED: 0,
    CHECKED_IN: 0,
    NO_SHOW: 0,
  };
  for (const g of statusGroups) {
    statusMap[g.status] = g._count._all;
  }

  return {
    channel: { online: onlineCount, walkin: walkinCount },
    status: statusMap,
    courts: courtGroups.map((g) => ({
      courtId: g.courtId,
      courtName: courtNameById.get(g.courtId) ?? `Court ${g.courtId}`,
      count: g._count._all,
    })),
  };
}

export async function findCashierBookingByRef(
  referenceNumber: string
): Promise<CashierBookingRowDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { referenceNumber },
    include: {
      court: { select: { name: true, location: true } },
      profile: {
        select: {
          fullName: true,
          phoneNumber: true,
          user: { select: { email: true } },
          channel: true,
        },
      },
    },
  });
  if (!row) return null;
  return toCashierRowDTO(row);
}

export async function markBookingCheckedIn(
  referenceNumber: string
): Promise<CashierBookingRowDTO> {
  await prisma.booking.update({
    where: { referenceNumber },
    data: { status: BookingStatus.CHECKED_IN, checkedInAt: new Date() },
  });
  const updated = await findCashierBookingByRef(referenceNumber);
  if (!updated)
    throw new Error('Booking ' + referenceNumber + ' not found after check-in');
  return updated;
}

export async function markBookingNoShow(
  referenceNumber: string
): Promise<CashierBookingRowDTO> {
  await prisma.booking.update({
    where: { referenceNumber },
    data: { status: BookingStatus.NO_SHOW, checkedInAt: null },
  });
  const updated = await findCashierBookingByRef(referenceNumber);
  if (!updated)
    throw new Error('Booking ' + referenceNumber + ' not found after no-show');
  return updated;
}

export async function markBookingsNoShowByIds(
  bookingIds: string[]
): Promise<void> {
  if (bookingIds.length === 0) return;
  await prisma.booking.updateMany({
    where: { id: { in: bookingIds } },
    data: { status: BookingStatus.NO_SHOW, checkedInAt: null },
  });
}

// -- Email DTOs ----------------------------------------------------------------

/**
 * Result of `data/booking-dto.ts:findLatestBookingForEmail` — the fields
 * needed to render and send the booking-confirmation email.
 */
export interface BookingEmailDTO {
  referenceNumber: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  total: number;
  courtName: string;
  venueName: string;
  userEmail: string | null;
  userName: string | null;
}

/**
 * Find the most recent booking for a profile — used by the email service to
 * render the booking-confirmation email. Returns `null` when no booking exists.
 */
export async function findLatestBookingForEmail(
  profileId: number
): Promise<BookingEmailDTO | null> {
  const row = await prisma.booking.findFirst({
    where: { profileId },
    orderBy: { createdAt: 'desc' },
    select: {
      referenceNumber: true,
      date: true,
      startTime: true,
      endTime: true,
      total: true,
      court: {
        select: {
          name: true,
          venue: { select: { name: true } },
        },
      },
      profile: {
        select: {
          user: { select: { email: true, name: true } },
        },
      },
    },
  });
  if (!row) return null;
  return {
    referenceNumber: row.referenceNumber,
    date: row.date,
    startTime: row.startTime,
    endTime: row.endTime,
    total: Number(row.total),
    courtName: row.court.name,
    venueName: row.court.venue.name,
    userEmail: row.profile.user?.email ?? null,
    userName: row.profile.user?.name ?? null,
  };
}

import 'server-only';

import { Prisma } from '@/prisma/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { getDayOfWeekPht } from '@/lib/operating-hours';
import { requirePermission, type RequirePermissionResult } from '@/services/permission-service';
import { ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import {
  aggregateRevenueInRange,
  countAdminBookings,
  countBookingsInRange,
  countCashierBookingsForDate,
  countCashierFilterFacets,
  countTotalCourts,
  findAdminBookings,
  findBlockedSlotsForCourt,
  findBookingByRef,
  findCashierBookingByRef,
  findCashierBookingsForDate,
  findConfirmedBookingsForCourtDate,
  findCustomerBookingByRef,
  findCustomerBookings,
  findOperatingHoursForDay,
  findRecentBookings,
  markBookingCheckedIn,
  markBookingNoShow,
  updateBookingStatus,
  countOutOfRangeUpcomingBookings,
  type CashierFilterFacets,
} from '@/data/booking-dto';
import type { BookingConfirmationDTO, BookingDTO } from '@/data/dto-types';
import type { CustomerBookingDTO } from '@/data/booking-dto';
import { getNextReferenceNumber } from '@/data/reference-sequence-dto';
import type {
  AdminBookingDetailDTO,
  CashierBookingRowDTO,
  CashierRowStatus,
  DashboardDataDTO,
} from '@/lib/dto/booking';
import { PERMISSIONS } from '@/constants/permissions';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { TimeSlot } from '@/lib/types';

/**
 * Booking service — auth + orchestration layer.
 *
 * The DTO (`data/booking-dto.ts`) is the data-transfer layer: its public
 * functions return typed DTOs. This service is the auth + orchestration
 * layer: it adds `requirePermission` (or session check) and orchestrates
 * multiple DTO calls.
 */
// Permission keys come from @/constants/permissions — see PERMISSIONS.BOOKINGS_*. AUTH_PERMISSIONS.ADMIN_ACCESS for admin.access.

// ─────────────────────────────────────────────────────────────────────────────
// Read use-cases (one-liner: auth + delegate to DTO)
// ─────────────────────────────────────────────────────────────────────────────

/** Customer views their own booking by reference. */
export async function getBookingForView(
  ref: string
): Promise<BookingConfirmationDTO | null | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return findBookingByRef(ref);
}

/** Customer views their own bookings list. Requires bookings.view permission. */
export async function getCustomerBookings(): Promise<CustomerBookingDTO[] | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  const user = result.user;
  return findCustomerBookings(user.id);
}


/** Admin dashboard — orchestrates 5 DTO queries and composes the result. */
export async function getAdminDashboardData(): Promise<DashboardDataDTO | RequirePermissionResult> {
  const result = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const todayRange = { date: { gte: today, lt: tomorrow } };

  const [
    todaysBookingsCount,
    todaysRevenueSum,
    totalCourts,
    upcomingCount,
    recentBookings,
  ] = await Promise.all([
    countBookingsInRange(todayRange),
    aggregateRevenueInRange(todayRange),
    countTotalCourts(),
    countBookingsInRange({
      status: 'CONFIRMED' as const,
      date: { gte: today },
    }),
    findRecentBookings(5), // already returns AdminBookingDTO[]
  ]);

  return {
    todaysBookings: todaysBookingsCount,
    todaysRevenue: todaysRevenueSum._sum.total
      ? Number(todaysRevenueSum._sum.total)
      : 0,
    totalCourts,
    upcomingBookings: upcomingCount,
    recentBookings, // pass through; DTO already mapped
  };
}

/** Paginated admin bookings list. */
export async function getAdminBookingsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{
  items: AdminBookingDetailDTO[];
  total: number;
  totalPages: number;
} | RequirePermissionResult> {
  const result = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const { page, pageSize, search } = params;
  const skip = (page - 1) * pageSize;

  const where = search
    ? {
        OR: [
          { referenceNumber: { contains: search } },
          { user: { profile: { fullName: { contains: search } } } },
          { user: { profile: { phoneNumber: { contains: search } } } },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    findAdminBookings({ where, skip, take: pageSize }), // already returns AdminBookingDetailDTO[]
    countAdminBookings(where),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  return { items, total, totalPages };
}

// ─────────────────────────────────────────────────────────────────────────────
// Orchestration (multi-call — body stays in the service)
// ─────────────────────────────────────────────────────────────────────────────

/** List available booking slots for a court on a date. Public. */
export async function getAvailableSlotsForDate(
  courtDbId: number,
  dateStr: string
): Promise<TimeSlot[]> {
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const dayOfWeek = getDayOfWeekPht(date);

  const operatingHours = await findOperatingHoursForDay(courtDbId, dayOfWeek);
  if (!operatingHours || operatingHours.closed) {
    return [];
  }

  const [bookings, blockedSlots] = await Promise.all([
    findConfirmedBookingsForCourtDate(courtDbId, date),
    findBlockedSlotsForCourt(courtDbId),
  ]);

  const dateOnly = date.toISOString().split('T')[0];
  const blockedTimes = blockedSlots
    .filter((slot) => slot.date.toISOString().split('T')[0] === dateOnly)
    .map((slot) => slot.time.toISOString().slice(11, 16));

  const slots: TimeSlot[] = operatingHours.hours.map((h) => {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    // @db.Time(0) values are stored at UTC midnight; on a PHT server
    // `.getHours()` returns the local hour (UTC + 8), which silently shifts
    // any slot hour < 8 into the wrong range. Use `.getUTCHours()` so the
    // value matches the PHT-anchored hour convention used elsewhere
    // (e.g. `getHourPht` in lib/operating-hours).
    const isBlocked = blockedTimes.includes(timeStr);
    const isBooked = bookings.some((booking) => {
      // @db.Time(0) stores HH:MM:SS at UTC midnight. `getUTCHours()` returns
      // the PHT-anchored hour (UTC hour + 8 wraps to 0-23). A booking that
      // ends at midnight (00:00) is stored as `endTime = 00:00:00 UTC = 24:00`.
      // Handle `endH === 0` as 24 so the range check covers hour 23.
      const bookingStart = booking.startTime.getUTCHours();
      const bookingEnd = booking.endTime.getUTCHours();
      const endH = bookingEnd === 0 ? 24 : bookingEnd;
      return h >= bookingStart && h < endH;
    });

    return { time: timeStr, available: !isBooked && !isBlocked };
  });

  return slots;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier read use-case
// ─────────────────────────────────────────────────────────────────────────────


/**
 * Translate the UI status filter (which can be the derived 'upcoming'
 * or any BookingStatus) into the `statuses` array the DTO expects,
 * plus an optional `startAt > now` filter for the 'upcoming' case.
 */
function translateCashierStatusFilter(
  status: CashierRowStatus | 'all'
): { statuses: BookingStatus[]; startAtFilter: Date | null } {
  if (status === 'all') {
    return { statuses: [], startAtFilter: null };
  }
  if (status === 'upcoming') {
    return { statuses: [BookingStatus.CONFIRMED], startAtFilter: new Date() };
  }
  return { statuses: [status as BookingStatus], startAtFilter: null };
}

/**
 * Cashier bookings list — paginated by date with search, channel, status,
 * and court filters. Requires bookings.view permission.
 *
 * The 'status' param is the tab context (single value: 'upcoming' to derive
 * the startAt filter, or 'all' for no status filter). The 'statuses' param
 * is the user's multi-select filter from the filter strip. When both are
 * present, the user filter wins: the tab's `status` only sets the startAt
 * filter for 'upcoming' tabs.
 */
export async function getCashierBookingsPage(params: {
  date: string;
  dateFrom?: string;
  search?: string;
  status: CashierRowStatus | 'all';
  statuses?: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
  page: number;
  pageSize: number;
}): Promise<{
  items: Awaited<ReturnType<typeof findCashierBookingsForDate>>;
  total: number;
  totalPages: number;
} | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const { startAtFilter } = translateCashierStatusFilter(params.status);
  // User-provided statuses[] wins over the tab's translation. When the
  // user hasn't picked any, the tab's translation still applies (empty
  // array for 'all', [CONFIRMED] for 'upcoming').
  const statuses: BookingStatus[] =
    params.statuses && params.statuses.length > 0
      ? params.statuses
      : translateCashierStatusFilter(params.status).statuses;

  const whereWithDate = {
    date: params.date,
    dateFrom: params.dateFrom,
    search: params.search,
    statuses,
    channel: params.channel,
    courtIds: params.courtIds,
    skip: (params.page - 1) * params.pageSize,
    take: params.pageSize,
  };

  // The 'upcoming' extra filter must be applied after the base query
  // because it is not expressible via the existing where-clause shape.
  if (startAtFilter !== null) {
    const baseItems = await findCashierBookingsForDate(whereWithDate);
    const filtered = baseItems.filter((row) => {
      return new Date(row.startAt) > startAtFilter;
    });
    // Pagination is post-filter for upcoming; total reflects filtered count.
    const start = (params.page - 1) * params.pageSize;
    const paged = filtered.slice(start, start + params.pageSize);
    return {
      items: paged,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / params.pageSize)),
    };
  }

  const [items, total] = await Promise.all([
    findCashierBookingsForDate(whereWithDate),
    countCashierBookingsForDate({
      date: params.date,
      dateFrom: params.dateFrom,
      search: params.search,
      statuses,
      channel: params.channel,
      courtIds: params.courtIds,
    }),
  ]);

  return {
    items,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
  };
}

/**
 * Cashier filter counts — the per-pill counts shown in the filter strip.
 * Reads the BASE date range (today or upcoming) but ignores the user's
 * currently-selected CHANNEL/STATUS/COURT filters, so the count badges stay
 * stable as the cashier toggles options.
 */
export async function getCashierFilterFacets(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: CashierRowStatus | 'all';
}): Promise<CashierFilterFacets | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const { statuses } = translateCashierStatusFilter(params.status);
  return countCashierFilterFacets({
    date: params.date,
    dateFrom: params.dateFrom,
    dateTo: params.dateTo,
    statuses,
  });
}

/**
 * Cashier out-of-range count — how many CONFIRMED bookings exist on/after
 * today that fall OUTSIDE the cashier's current [dateFrom, dateTo] window.
 * Drives the "N bookings just outside this range" banner so cashiers never
 * wonder where a freshly-created booking went when the default window
 * doesn't cover it.
 *
 * Reads only the date + status dimensions — ignores channel/status/court
 * filters the cashier may have toggled — so the banner reflects "is there
 * anything you should be seeing that's not showing?", not "is there
 * anything matching your current filter outside the window?".
 */
export async function getOutOfRangeUpcomingCount(params: {
  today: string;
  dateFrom: string;
  dateTo: string;
}): Promise<number | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_VIEW);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  return countOutOfRangeUpcomingBookings(params);
}

// ─────────────────────────────────────────────────────────────────────────────
// Write use-cases
// ─────────────────────────────────────────────────────────────────────────────

/** Customer creates a booking. Requires a session. */
export async function createBookingForUser(data: {
  courtDbId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
}): Promise<BookingDTO | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_CREATE);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }
  const user = result.user;

  // Resolve the customer's profile id (Int) from the authenticated user.
  // Every booking is FK-linked to Profile, even for registered users.
  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!profile) {
    throw new Error('No profile linked to the current user.');
  }

  // ── Overlap detection: reject if any active booking occupies this interval ──
  // Standard interval overlap: (startA < endB) AND (endA > startB).
  // Anchor the date at UTC midnight and the times at UTC `HH:MM:SS.000Z` so
  // the literal PHT-anchored hour matches the stored `@db.Time(0)` value
  // (which is stored as `UTC midnight + PHT hour`). This mirrors the cashier
  // overlap query at `actions/cashier-booking-actions.ts:236`.
  const newStart = new Date(`1970-01-01T${data.startTime}:00.000Z`);
  const newEnd   = new Date(`1970-01-01T${data.endTime}:00.000Z`);
  const date = new Date(`${data.date}T00:00:00.000Z`);
  const overlapping = await prisma.booking.findMany({
    where: {
      courtId: data.courtDbId,
      date,
      status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      startTime: { lt: newEnd },
      endTime:   { gt: newStart },
    },
    select: { startTime: true, endTime: true },
  });

  if (overlapping.length > 0) {
    const conflictHours = overlapping.flatMap((o) => {
      // Stored hours are PHT-anchored (UTC midnight + PHT hour).
      const s = o.startTime.getUTCHours();
      const e = o.endTime.getUTCHours();
      return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
    });
    throw new ForbiddenError(
      `Some hours were just booked (${conflictHours.join(', ')}). Please pick a different time.`
    );
  }
  // ───────────────────────────────────────────────────────────────────────────

  const booking = await createBooking({
    profileId: profile.id,
    idempotencyKey: data.idempotencyKey,
    courtId: data.courtDbId,
    date,
    startTime: newStart,
    endTime: newEnd,
    subtotal: data.subtotal,
    convenienceFee: data.convenienceFee,
    total: data.total,
    paymentMethod: data.paymentMethod,
  });

  return { referenceNumber: booking.referenceNumber };
}

type CreateBookingInput = {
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

export async function createBooking(input: CreateBookingInput) {
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: {
          idempotencyKey: input.idempotencyKey,
        },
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
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        return existing;
      }
    }
    throw error;
  }
}

/**
 * Customer cancels their own booking. Requires `bookings.update` permission
 * (granted to the `customer` and `staff` roles via the permission seed).
 *
 * Ownership is enforced in two layers:
 *   1. `findCustomerBookingByRef(referenceNumber, userId)` — returns null for
 *      references that don't exist OR belong to someone else. We surface this
 *      as a 404-style forbidden so we don't leak existence.
 *   2. The status + startTime guard enforces the cancel rule:
 *        status === CONFIRMED && startTime > now
 *      Anything else throws `ForbiddenError` with a human-readable message.
 */
export async function cancelBookingForUser(input: {
  userId: string;
  referenceNumber: string;
}): Promise<CustomerBookingDTO | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const booking = await findCustomerBookingByRef(
    input.referenceNumber,
    input.userId
  );
  if (!booking) {
    throw new ForbiddenError('Booking not found');
  }

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw new ForbiddenError('Only confirmed bookings can be cancelled');
  }

  const startAt = new Date(`${booking.date}T${booking.startTime}`);
  if (Number.isNaN(startAt.getTime()) || startAt <= new Date()) {
    throw new ForbiddenError('Only future bookings can be cancelled');
  }

  return updateBookingStatus(
    input.referenceNumber,
    input.userId,
    BookingStatus.CANCELLED
  );
}

/**
 * Cashier checks a customer in. Validates:
 *   1. The caller has bookings.update permission.
 *   2. The booking is currently CONFIRMED.
 *   3. now >= startAt (the play window has opened).
 *   4. now < endAt (the play window has not yet closed).
 * Throws ForbiddenError with a human-readable message on any failure.
 */
export async function checkInBooking(input: {
  referenceNumber: string;
}): Promise<CashierBookingRowDTO | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const booking = await findCashierBookingByRef(input.referenceNumber);
  if (!booking) {
    throw new ForbiddenError(`Booking ${input.referenceNumber} not found`);
  }

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw new ForbiddenError(
      `Cannot check in a booking with status ${booking.status}`
    );
  }

  const now = new Date();
  const startAt = new Date(booking.startAt);
  const endAt = new Date(booking.endAt);

  if (now < startAt) {
    throw new ForbiddenError(
      `Check-in opens at ${booking.startTime}. Please wait.`
    );
  }
  if (now >= endAt) {
    throw new ForbiddenError(
      `Booking ended at ${booking.endTime}. Mark as No Show instead.`
    );
  }

  return markBookingCheckedIn(input.referenceNumber);
}

/**
 * Cashier marks a confirmed booking as no-show.
 * Validates:
 *   1. The caller has bookings.update permission.
 *   2. The booking is currently CONFIRMED.
 * Throws ForbiddenError with a human-readable message on failure.
 */
export async function markNoShow(input: {
  referenceNumber: string;
}): Promise<CashierBookingRowDTO | RequirePermissionResult> {
  const result = await requirePermission(PERMISSIONS.BOOKINGS_UPDATE);
  if (result.type !== ActionResult.SUCCESS) {
    return result;
  }

  const booking = await findCashierBookingByRef(input.referenceNumber);
  if (!booking) {
    throw new ForbiddenError(`Booking ${input.referenceNumber} not found`);
  }

  if (booking.status !== BookingStatus.CONFIRMED) {
    throw new ForbiddenError(
      `Cannot mark as No Show a booking with status ${booking.status}`
    );
  }

  return markBookingNoShow(input.referenceNumber);
}

import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { Prisma } from '@/prisma/generated/prisma/client';
import { formatDate, formatTime,  } from './dto-helpers';
import { getYmdPht } from '@/lib/operating-hours';
import type {
  BookingConfirmationDTO,
  BookingDTO,
  BookingRevenueAggregate,
  CustomerBookingDTO,
} from './dto-types';
import type {
  AdminBookingDTO,
  AdminBookingDetailDTO,
  BookingStatusDTO,
  BlockedTimeDTO,
  CashierBookingRowDTO,
  CashierRowStatus,
  ConfirmedBookingSlotDTO,
  OperatingHoursDTO,
} from '@/lib/dto/booking';

/**
 * Booking DTO — pure data access.
 *
 * Every public function returns a typed DTO shape (or array of one) so the
 * caller receives the same shape regardless of where the data came from.
 * Internal helpers (used by the service's orchestration) return narrow
 * internal DTOs (`OperatingHoursDTO`, `ConfirmedBookingSlotDTO`,
 * `BlockedTimeDTO`) — not the full Prisma row — but their date/time
 * fields stay as `Date` so the service can read `.getHours()` /
 * `.toISOString()` directly without re-parsing.
 *
 * Function naming: `find*` for single-row lookups, `count*` for `count()`,
 * `aggregate*` for `aggregate()`, `create*` for mutations.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Public DTO-returning queries
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Find a single booking by reference and return it as a
 * `BookingConfirmationDTO`. Returns `null` if no booking matches.
 */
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

/**
 * Find the most recent N bookings and return them as `AdminBookingDTO[]`.
 * The status is mapped to the UI string via `mapStatusToUI`.
 */
export async function findRecentBookings(
  limit: number
): Promise<AdminBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    take: limit,
    orderBy: { createdAt: 'desc' },
    include: { court: { select: { name: true } } },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtName: b.court.name,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    total: Number(b.total),
    status: b.status.toString().toLowerCase() as BookingStatusDTO,
  }));
}

/**
 * Paginated admin bookings list, returned as `AdminBookingDetailDTO[]`.
 * Each row is mapped inline (court + user + profile + Decimal → number).
 */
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
      user: {
        include: { profile: { select: { fullName: true, phoneNumber: true } } },
      },
    },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    userName: b.profile?.fullName ?? b.user?.profile?.fullName ?? 'Unknown',
    userPhone: b.profile?.phoneNumber ?? b.user?.profile?.phoneNumber ?? null,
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

// ─────────────────────────────────────────────────────────────────────────────
// Primitives (returned to the service for further orchestration)
// ─────────────────────────────────────────────────────────────────────────────

/** Count bookings matching a where clause. */
export async function countBookingsInRange(
  where: Prisma.BookingWhereInput
): Promise<number> {
  return prisma.booking.count({ where });
}

/** Aggregate the revenue sum for bookings matching a where clause. */
export async function aggregateRevenueInRange(
  where: Prisma.BookingWhereInput
): Promise<BookingRevenueAggregate> {
  return prisma.booking.aggregate({
    where,
    _sum: { total: true },
  });
}

/** Count all courts. */
export async function countTotalCourts(): Promise<number> {
  return prisma.court.count();
}

/** Count admin bookings matching a where clause. */
export async function countAdminBookings(
  where: Prisma.BookingWhereInput
): Promise<number> {
  return prisma.booking.count({ where });
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal building blocks (narrow DTOs, used by the service for orchestration)
// ─────────────────────────────────────────────────────────────────────────────

/** Find operating hours for a court on a given day-of-week. */
export async function findOperatingHoursForDay(
  courtId: number,
  dayOfWeek: number
): Promise<OperatingHoursDTO | null> {
  const row = await prisma.operatingHours.findFirst({
    where: { courtId, dayOfWeek },
    include: { slots: { select: { hour: true }, orderBy: { hour: 'asc' } } },
  });
  if (!row) return null;
  // Derive openTime/closeTime from slot hours for backwards compatibility.
  // These Date objects represent "time-of-day at UTC midnight"; callers only use
  // .getHours() which returns the local-TZ hour, matching the old @db.Time(0)
  // storage convention.
  const hours = row.slots.map((s) => s.hour);
  const minHour = hours[0] ?? 0;
  const maxHour = hours[hours.length - 1] ?? 0;
  return {
    closed: row.closed,
    openTime: new Date(`1970-01-01T${String(minHour).padStart(2, '0')}:00:00.000Z`),
    closeTime: new Date(`1970-01-01T${String(maxHour + 1).padStart(2, '0')}:00:00.000Z`),
  };
}

/** Find confirmed bookings for a court on a date (start/end times only). */
export async function findConfirmedBookingsForCourtDate(
  courtId: number,
  date: Date
): Promise<ConfirmedBookingSlotDTO[]> {
  const rows = await prisma.booking.findMany({
    where: {
      courtId,
      date,
      status: BookingStatus.CONFIRMED,
    },
    select: { startTime: true, endTime: true },
  });
  return rows.map((row) => ({
    startTime: row.startTime,
    endTime: row.endTime,
  }));
}

/** Find blocked slots for a court. */
export async function findBlockedSlotsForCourt(
  courtId: number
): Promise<BlockedTimeDTO[]> {
  const rows = await prisma.blockedSlot.findMany({
    where: { courtId },
  });
  return rows.map((row) => ({
    date: row.date,
    time: row.time,
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Create a booking record. Caller is responsible for auth and reference-number
 * generation. The booking is created with `duration: 1` and
 * `status: BookingStatus.CONFIRMED`.
 */
export async function createBookingRecord(data: {
  courtId: number;
  userId: string;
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
    data: {
      ...data,
      duration: 1,
      status: BookingStatus.CONFIRMED,
    },
  });
  return { referenceNumber: booking.referenceNumber };
}

/**
 * Customer bookings list — returns all bookings for a given user, mapped to
 * `CustomerBookingDTO`. Status is returned as the raw Prisma `BookingStatus` enum value.
 */
export async function findCustomerBookings(
  userId: string
): Promise<CustomerBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    include: { court: { select: { id: true, uuid: true, name: true, location: true } } },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtDbId: b.court.id,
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
  }));
}

/**
 * Customer bookings list filtered by status — returns bookings for a given user
 * where status matches one of the provided values.
 */
export async function findCustomerBookingsByStatus(
  userId: string,
  statuses: BookingStatus[]
): Promise<CustomerBookingDTO[]> {
  const rows = await prisma.booking.findMany({
    where: { userId, status: { in: statuses } },
    orderBy: { date: 'desc' },
    include: { court: { select: { id: true, uuid: true, name: true, location: true } } },
  });
  return rows.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtDbId: b.court.id,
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
  }));
}

/**
 * Find a single booking by reference number AND owner user id. Used by the
 * cancel flow to enforce ownership in one Prisma round-trip — `null` means
 * either the reference is unknown or it belongs to another user (deliberately
 * indistinguishable to avoid leaking existence).
 */
export async function findCustomerBookingByRef(
  referenceNumber: string,
  userId: string
): Promise<CustomerBookingDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { referenceNumber },
    include: { court: { select: { id: true, uuid: true, name: true, location: true } } },
  });
  if (!row || row.userId !== userId) return null;
  return {
    id: row.id,
    referenceNumber: row.referenceNumber,
    courtDbId: row.court.id,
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
  };
}

/**
 * Update a booking's status for a given owner. The compound where on
 * (referenceNumber, userId) enforces ownership at the DB layer — a caller
 * without the correct `userId` gets a P2025 "not found" rather than a status
 * change on someone else's booking.
 *
 * Returns the updated `CustomerBookingDTO` so the service layer can hand it
 * to the action without re-querying.
 */
export async function updateBookingStatus(
  referenceNumber: string,
  userId: string,
  nextStatus: BookingStatus
): Promise<CustomerBookingDTO> {
  await prisma.booking.update({
    where: { referenceNumber, userId },
    data: { status: nextStatus },
  });
  const updated = await findCustomerBookingByRef(referenceNumber, userId);
  if (!updated) {
    // Defensive: only reachable if the row is deleted between update + select,
    // which can't happen in a normal flow.
    throw new Error(`Booking ${referenceNumber} not found after update`);
  }
  return updated;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier Booking List (Task 3)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Faithful model of Prisma's Decimal interface — only the method we call at runtime.
 */
interface Decimalish {
  toNumber: () => number;
}

/**
 * Build a UTC Date for the given venue-local date + HH:mm time.
 * E.g. date='2026-08-11', time='09:00' → 2026-08-11T01:00:00.000Z (PHT = UTC+8).
 */
function buildStartAt(date: string, time: string): Date {
  const shifted = new Date(`${date}T${time}:00+08:00`);
  return shifted;
}

/**
 * Map a booking row to its UI row status.
 * "upcoming" is a derived state for CONFIRMED bookings whose startAt is still in the future.
 */
export function toRowStatus(
  status: BookingStatus,
  startAt: Date
): CashierRowStatus {
  if (status === BookingStatus.CONFIRMED && startAt > new Date()) {
    return 'upcoming';
  }
  return status as CashierRowStatus;
}

/**
 * Map a Prisma booking row to a CashierBookingRowDTO.
 */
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
  profile: { fullName: string; phoneNumber: string | null } | null;
  user: {
    email: string;
    profile: { fullName: string; phoneNumber: string | null } | null;
  } | null;
  subtotal: Decimalish;
  convenienceFee: Decimalish;
  total: Decimalish;
  paymentMethod: PaymentMethod | null;
}): CashierBookingRowDTO {
  const dateYmd = getYmdPht(b.date);
  const startHHmm = formatTime(b.startTime);
  const endHHmm = formatTime(b.endTime);

  const startAt = buildStartAt(dateYmd, startHHmm);
  const endAt = buildStartAt(dateYmd, endHHmm);

  return {
    id: b.id,
    referenceNumber: b.referenceNumber,
    date: dateYmd,
    startTime: startHHmm,
    endTime: endHHmm,
    duration: b.duration,
    customerName: b.profile?.fullName ?? 'Unknown',
    customerPhone: b.profile?.phoneNumber ?? null,
    customerEmail: b.user?.email ?? null,
    courtName: b.court.name,
    courtVenue: b.court.location,
    subtotal: Number(b.subtotal),
    convenienceFee: Number(b.convenienceFee),
    total: Number(b.total),
    paymentMethod: b.paymentMethod,
    status: b.status,
    rowStatus: toRowStatus(b.status, startAt),
    checkedInAt: b.checkedInAt?.toISOString() ?? null,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
  };
}

export async function findCashierBookingsForDate(params: {
  date: string;          // yyyy-MM-dd (exact day, used when dateFrom absent)
  dateFrom?: string;     // yyyy-MM-dd (open-ended range start; takes precedence when present)
  search?: string;
  statuses: BookingStatus[];   // empty array = no status filter
  skip: number;
  take: number;
}): Promise<CashierBookingRowDTO[]> {
  // When dateFrom is provided, use an open-ended range (gte only).
  // When absent, fall back to the exact-day window for backward compatibility.
  const dateFilter = params.dateFrom
    ? { date: { gte: new Date(`${params.dateFrom}T00:00:00.000Z`) } }
    : (() => {
        const dayStart = new Date(`${params.date}T00:00:00.000Z`);
        const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
        return { date: { gte: dayStart, lt: dayEnd } };
      })();

  const statusFilter =
    params.statuses.length > 0 ? { status: { in: params.statuses } } : {};

  const searchFilter = params.search
    ? {
        OR: [
          { referenceNumber: { contains: params.search } },
          { user: { profile: { fullName: { contains: params.search } } } },
          { user: { profile: { phoneNumber: { contains: params.search } } } },
          { user: { email: { contains: params.search } } },
        ],
      }
    : {};

  const rows = await prisma.booking.findMany({
    where: {
      ...dateFilter,
      ...statusFilter,
      ...searchFilter,
    },
    skip: params.skip,
    take: params.take,
    orderBy: [{ startTime: 'asc' }, { createdAt: 'desc' }],
    include: {
      court: { select: { name: true, location: true } },
      profile: { select: { fullName: true, phoneNumber: true } },
      user: {
        select: {
          email: true,
          profile: { select: { fullName: true, phoneNumber: true } },
        },
      },
    },
  });

  return rows.map(toCashierRowDTO);
}

export async function countCashierBookingsForDate(params: {
  date: string;
  dateFrom?: string;
  search?: string;
  statuses: BookingStatus[];
}): Promise<number> {
  const dateFilter = params.dateFrom
    ? { date: { gte: new Date(`${params.dateFrom}T00:00:00.000Z`) } }
    : (() => {
        const dayStart = new Date(`${params.date}T00:00:00.000Z`);
        const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
        return { date: { gte: dayStart, lt: dayEnd } };
      })();

  const statusFilter =
    params.statuses.length > 0 ? { status: { in: params.statuses } } : {};

  const searchFilter = params.search
    ? {
        OR: [
          { referenceNumber: { contains: params.search } },
          { user: { profile: { fullName: { contains: params.search } } } },
          { user: { profile: { phoneNumber: { contains: params.search } } } },
          { user: { email: { contains: params.search } } },
        ],
      }
    : {};

  return prisma.booking.count({
    where: {
      ...dateFilter,
      ...statusFilter,
      ...searchFilter,
    },
  });
}

export async function findCashierBookingByRef(
  referenceNumber: string
): Promise<CashierBookingRowDTO | null> {
  const row = await prisma.booking.findUnique({
    where: { referenceNumber },
    include: {
      court: { select: { name: true, location: true } },
      profile: { select: { fullName: true, phoneNumber: true } },
      user: {
        select: {
          email: true,
          profile: { select: { fullName: true, phoneNumber: true } },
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
    data: {
      status: BookingStatus.CHECKED_IN,
      checkedInAt: new Date(),
    },
  });
  const updated = await findCashierBookingByRef(referenceNumber);
  if (!updated) {
    throw new Error(`Booking ${referenceNumber} not found after check-in`);
  }
  return updated;
}

export async function markBookingNoShow(
  referenceNumber: string
): Promise<CashierBookingRowDTO> {
  await prisma.booking.update({
    where: { referenceNumber },
    data: {
      status: BookingStatus.NO_SHOW,
      checkedInAt: null,
    },
  });
  const updated = await findCashierBookingByRef(referenceNumber);
  if (!updated) {
    throw new Error(`Booking ${referenceNumber} not found after no-show`);
  }
  return updated;
}

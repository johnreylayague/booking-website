import 'server-only';

import { getSessionUserDTO } from '@/data/auth';
import { requirePermission } from '@/services/permission-service';
import {
  aggregateRevenueInRange,
  countAdminBookings,
  countBookingsInRange,
  countTotalCourts,
  createBookingRecord,
  findAdminBookings,
  findBlockedSlotsForCourt,
  findBookingByRef,
  findConfirmedBookingsForCourtDate,
  findCustomerBookings,
  findCustomerBookingsByStatus,
  findOperatingHoursForDay,
  findRecentBookings,
} from '@/data/booking-dto';
import type { AdminBookingDetailDTO, DashboardDataDTO } from '@/lib/dto/booking';
import type { BookingConfirmationDTO, BookingDTO, CustomerBookingDTO } from '@/data/dto-types';
import type { PermissionString } from '@/lib/auth/permissions-seed';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { TimeSlot } from '@/lib/types';

/**
 * Booking service — auth + orchestration layer.
 *
 * The DTO (`data/booking-dto.ts`) is the data-transfer layer: its public
 * functions return typed DTOs. This service is the auth + orchestration
 * layer: it adds `requirePermission` (or session check) and orchestrates
 * multiple DTO calls.
 *
 * Permission keys. Keep these in sync with `auth_permission.key`.
 * Wildcards (`bookings.*`) cover all booking sub-actions.
 */
const BOOKING_KEYS = {
  view:  'bookings.view'  as PermissionString,
  admin: 'bookings.*'     as PermissionString,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Read use-cases (one-liner: auth + delegate to DTO)
// ─────────────────────────────────────────────────────────────────────────────

/** Customer views their own booking by reference. */
export async function getBookingForView(
  ref: string
): Promise<BookingConfirmationDTO | null> {
  await requirePermission(BOOKING_KEYS.view);
  return findBookingByRef(ref);
}

/** Customer views their own bookings list. Requires bookings.view permission. */
export async function getCustomerBookings(): Promise<CustomerBookingDTO[]> {
  const user = await requirePermission(BOOKING_KEYS.view);
  return findCustomerBookings(user.id);
}

/** Customer bookings filtered by tab. Requires bookings.view permission. */
export async function getCustomerBookingsByTab(
  tab: 'upcoming' | 'past' | 'cancelled'
): Promise<CustomerBookingDTO[]> {
  const user = await requirePermission(BOOKING_KEYS.view);
  const statuses: BookingStatus[] =
    tab === 'upcoming'
      ? [BookingStatus.CONFIRMED]
      : tab === 'past'
        ? [BookingStatus.COMPLETED]
        : [BookingStatus.CANCELLED, BookingStatus.REFUNDED];
  return findCustomerBookingsByStatus(user.id, statuses);
}

/** Admin dashboard — orchestrates 5 DTO queries and composes the result. */
export async function getAdminDashboardData(): Promise<DashboardDataDTO> {
  await requirePermission(BOOKING_KEYS.admin);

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
    countBookingsInRange({ status: 'CONFIRMED' as const, date: { gte: today } }),
    findRecentBookings(5),                  // already returns AdminBookingDTO[]
  ]);

  return {
    todaysBookings: todaysBookingsCount,
    todaysRevenue: todaysRevenueSum._sum.total ? Number(todaysRevenueSum._sum.total) : 0,
    totalCourts,
    upcomingBookings: upcomingCount,
    recentBookings,                         // pass through; DTO already mapped
  };
}

/** Paginated admin bookings list. */
export async function getAdminBookingsPage(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
  await requirePermission(BOOKING_KEYS.admin);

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
    findAdminBookings({ where, skip, take: pageSize }),   // already returns AdminBookingDetailDTO[]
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
  const date = new Date(dateStr);
  const dayOfWeek = date.getDay();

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

  const slots: TimeSlot[] = [];
  const openHour = operatingHours.openTime.getHours();
  const closeHour = operatingHours.closeTime.getHours();

  for (let h = openHour; h < closeHour; h++) {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    const isBlocked = blockedTimes.includes(timeStr);
    const isBooked = bookings.some((booking) => {
      const bookingStart = booking.startTime.getHours();
      const bookingEnd = booking.endTime.getHours();
      return h >= bookingStart && h < bookingEnd;
    });

    slots.push({ time: timeStr, available: !isBooked && !isBlocked });
  }

  return slots;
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
}): Promise<BookingDTO> {
  const user = await getSessionUserDTO();
  if (!user) {
    throw new Error('Unauthorized');
  }

  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, '0');
  const referenceNumber = `CA-${year}-${random}`;

  await createBookingRecord({
    courtId: data.courtDbId,
    userId: user.id,
    date: new Date(data.date),
    startTime: new Date(`1970-01-01T${data.startTime}:00`),
    endTime: new Date(`1970-01-01T${data.endTime}:00`),
    subtotal: data.subtotal,
    convenienceFee: data.convenienceFee,
    total: data.total,
    paymentMethod: data.paymentMethod,
    referenceNumber,
  });

  return { referenceNumber };
}

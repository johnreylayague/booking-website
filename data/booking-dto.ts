import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import type { Decimal } from '@prisma/client/runtime/client';
import { TimeSlot } from '@/lib/types';
import { getCurrentSession } from '@/data/auth';
import type { AdminBookingDTO, AdminBookingDetailDTO, DashboardDataDTO } from '@/lib/dto/booking';

export interface BookingConfirmationDTO {
  referenceNumber: string;
  courtName: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  total: number;
}

export interface BookingDTO {
  referenceNumber: string;
}

export async function getBookingDTO(ref: string): Promise<BookingConfirmationDTO | null> {
  const booking = await prisma.booking.findUnique({
    where: { referenceNumber: ref },
    include: { court: true },
  });

  if (!booking) return null;

  return {
    referenceNumber: booking.referenceNumber,
    courtName: booking.court.name,
    venue: booking.court.location,
    date: booking.date.toISOString().split('T')[0],
    startTime: booking.startTime.toString().slice(0, 5),
    endTime: booking.endTime.toString().slice(0, 5),
    total: Number(booking.total),
  };
}

export async function createBooking(data: {
  courtDbId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
}): Promise<BookingDTO> {
  const session = await getCurrentSession();
  if (!session?.user?.id) {
    throw new Error('Unauthorized');
  }

  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, '0');
  const referenceNumber = `CA-${year}-${random}`;

  const booking = await prisma.booking.create({
    data: {
      referenceNumber,
      userId: session.user.id,
      courtId: data.courtDbId,
      date: new Date(data.date),
      startTime: new Date(`1970-01-01T${data.startTime}:00`),
      endTime: new Date(`1970-01-01T${data.endTime}:00`),
      duration: 1,
      subtotal: data.subtotal,
      convenienceFee: data.convenienceFee,
      total: data.total,
      status: BookingStatus.CONFIRMED,
      paymentMethod: data.paymentMethod,
    },
  });

  return { referenceNumber: booking.referenceNumber };
}

export async function getAvailableSlots(
  courtDbId: number,
  dateStr: string
): Promise<TimeSlot[]> {
  const date = new Date(dateStr);
  const dayOfWeek = date.getDay();

  const operatingHours = await prisma.operatingHours.findFirst({
    where: { courtId: courtDbId, dayOfWeek },
  });

  if (!operatingHours || operatingHours.closed) {
    return [];
  }

  const bookings = await prisma.booking.findMany({
    where: {
      courtId: courtDbId,
      date: date,
      status: BookingStatus.CONFIRMED,
    },
    select: { startTime: true, endTime: true },
  });

  // Query blocked slots for this court
  const blockedSlots = await prisma.blockedSlot.findMany({
    where: { courtId: courtDbId },
  });

  const dateOnly = date.toISOString().split('T')[0];
  const blockedTimes = blockedSlots
    .filter(slot => slot.date.toISOString().split('T')[0] === dateOnly)
    .map(slot => slot.time.toISOString().slice(11, 16));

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

function mapStatusToUI(status: BookingStatus): AdminBookingDTO['status'] {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return 'upcoming';
    case BookingStatus.COMPLETED:
      return 'completed';
    case BookingStatus.CANCELLED:
      return 'cancelled';
    case BookingStatus.REFUNDED:
      return 'refunded';
    default:
      return 'upcoming';
  }
}

function mapBookingToDetailDTO(booking: {
  id: string;
  referenceNumber: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  subtotal: Decimal;
  convenienceFee: Decimal;
  total: Decimal;
  status: BookingStatus;
  createdAt: Date;
  court: { name: string; location: string };
  user: { profile: { fullName: string; phoneNumber: string | null } | null };
}): AdminBookingDetailDTO {
  return {
    id: booking.id,
    referenceNumber: booking.referenceNumber,
    userName: booking.user.profile?.fullName ?? 'Unknown',
    userPhone: booking.user.profile?.phoneNumber ?? null,
    courtName: booking.court.name,
    courtVenue: booking.court.location,
    date: formatDate(booking.date),
    startTime: formatTime(booking.startTime),
    endTime: formatTime(booking.endTime),
    subtotal: Number(booking.subtotal),
    convenienceFee: Number(booking.convenienceFee),
    total: Number(booking.total),
    status: mapStatusToUI(booking.status),
    createdAt: booking.createdAt.toISOString(),
  };
}

function formatDate(date: Date): string {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTime(time: Date): string {
  return time.toString().slice(0, 5); // e.g. "09:00"
}

export async function getAdminDashboardData(): Promise<DashboardDataDTO> {
  const session = await getCurrentSession();
  if (!session?.user) {
    throw new Error('Unauthorized');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

  const [
    todaysBookingsCount,
    todaysRevenueSum,
    totalCourts,
    upcomingCount,
    recentBookingsRaw,
  ] = await Promise.all([
    prisma.booking.count({
      where: { date: { gte: today, lt: tomorrow } },
    }),
    prisma.booking.aggregate({
      where: { date: { gte: today, lt: tomorrow } },
      _sum: { total: true },
    }),
    prisma.court.count(),
    prisma.booking.count({
      where: {
        status: BookingStatus.CONFIRMED,
        date: { gte: today },
      },
    }),
    prisma.booking.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { court: { select: { name: true } } },
    }),
  ]);

  const recentBookings: AdminBookingDTO[] = recentBookingsRaw.map((b) => ({
    id: b.id,
    referenceNumber: b.referenceNumber,
    courtName: b.court.name,
    date: formatDate(b.date),
    startTime: formatTime(b.startTime),
    endTime: formatTime(b.endTime),
    total: Number(b.total),
    status: mapStatusToUI(b.status),
  }));

  return {
    todaysBookings: todaysBookingsCount,
    todaysRevenue: todaysRevenueSum._sum.total ? Number(todaysRevenueSum._sum.total) : 0,
    totalCourts,
    upcomingBookings: upcomingCount,
    recentBookings,
  };
}

export async function getAdminBookingsDTO(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<{ items: AdminBookingDetailDTO[]; total: number; totalPages: number }> {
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

  const [bookings, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
      include: {
        court: { select: { name: true, location: true } },
        user: { include: { profile: { select: { fullName: true, phoneNumber: true } } } },
      },
    }),
    prisma.booking.count({ where }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  return {
    items: bookings.map(mapBookingToDetailDTO),
    total,
    totalPages,
  };
}

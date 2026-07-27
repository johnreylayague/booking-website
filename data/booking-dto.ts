import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus, PaymentMethod } from '@/prisma/generated/prisma/enums';
import { TimeSlot } from '@/lib/types';
import { getCurrentSession } from '@/data/auth';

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

  const slots: TimeSlot[] = [];
  const openHour = operatingHours.openTime.getHours();
  const closeHour = operatingHours.closeTime.getHours();

  for (let h = openHour; h < closeHour; h++) {
    const timeStr = `${h.toString().padStart(2, '0')}:00`;

    const isBooked = bookings.some((booking) => {
      const bookingStart = booking.startTime.getHours();
      const bookingEnd = booking.endTime.getHours();
      return h >= bookingStart && h < bookingEnd;
    });

    slots.push({ time: timeStr, available: !isBooked });
  }

  return slots;
}

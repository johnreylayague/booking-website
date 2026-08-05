'use server';

import {
  getAvailableSlotsForDate,
  createBookingForUser,
} from '@/services/booking-service';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { TimeSlot } from '@/lib/types';
import { revalidatePath } from 'next/cache';
import { bookCourtSchema } from '@/lib/schemas/booking-schema';

export async function getAvailableSlots(
  courtDbId: number,
  dateStr: string
): Promise<TimeSlot[]> {
  return getAvailableSlotsForDate(courtDbId, dateStr);
}

export async function bookCourt(data: {
  courtDbId: number;
  date: string;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  idempotencyKey: string;
}) {
  const parsed = bookCourtSchema.safeParse(data);
  if (!parsed.success) {
    throw parsed.error;
  }

  const booking = await createBookingForUser(parsed.data);
  revalidatePath('/bookings');
  return booking;
}
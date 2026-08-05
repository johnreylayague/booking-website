'use server';

import {
  getAvailableSlotsForDate,
  createBookingForUser,
} from '@/services/booking-service';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { TimeSlot } from '@/lib/types';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { bookCourtSchema, BookCourtFormState } from '@/lib/schemas/booking-schema';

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
}): Promise<BookCourtFormState> {
  const parsed = bookCourtSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: 'validation',
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const booking = await createBookingForUser(parsed.data);
    revalidatePath('/bookings');
    return {
      type: 'success',
      booking: { referenceNumber: booking.referenceNumber },
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: 'unauthorized',
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return { type: 'forbidden', message: error.message };
    }
    console.error('bookCourt failed:', error);
    return {
      type: 'unexpected',
      message: 'An error occurred. Please try again.',
    };
  }
}
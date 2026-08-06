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
import {
  bookCourtSchema,
  BookCourtFormState,
} from '@/lib/schemas/booking-schema';
import { ActionResult } from '@/lib/utils/action-result';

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
  // ── TEMP: branch simulators — uncomment ONE return to bypass everything below ──
  // return { type: ActionResult.SUCCESS, booking: { referenceNumber: 'TEST-12345' } };
  // throw new UnauthorizedError('TEST: simulated unauthorized');   // hits UNAUTHORIZED branch
  // throw new ForbiddenError('TEST: simulated missing permission'); // hits FORBIDDEN branch
  // throw new Error('TEST: simulated DB failure');                // hits UNEXPECTED branch
  // return {
  //   type: ActionResult.VALIDATION,
  //   message: 'TEST: please fix the highlighted fields',
  //   errors: { paymentMethod: ['TEST: invalid payment method'] },
  // };

  const parsed = bookCourtSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const booking = await createBookingForUser(parsed.data);
    revalidatePath('/bookings');
    return {
      type: ActionResult.SUCCESS,
      booking: { referenceNumber: booking.referenceNumber },
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: 'You do not have permission to perform this action.',
      };
    }
    console.error('bookCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}
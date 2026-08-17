'use server';

import {
  getAvailableSlotsForDate,
  createBookingForUser,
  cancelBookingForUser,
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
import {
  cancelBookingInputSchema,
  CancelBookingFormState,
} from '@/lib/schemas/cancel-booking-schema';
import { ActionResult } from '@/lib/utils/action-result';
import { requireAuth } from '@/actions/auth-actions';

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
    if ('type' in booking) {
      if (booking.type === ActionResult.UNAUTHORIZED) {
        return {
          type: ActionResult.UNAUTHORIZED,
          message: 'Please log in to continue',
        };
      }
      if (booking.type === ActionResult.FORBIDDEN) {
        return {
          type: ActionResult.FORBIDDEN,
          message: booking.message,
        };
      }
      // `RequirePermissionResult.SUCCESS` shouldn't occur — `requireAuth` already authenticated.
      return {
        type: ActionResult.UNEXPECTED,
        message: 'An error occurred. Please try again.',
      };
    }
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
        message: error.message,
      };
    }
    console.error('bookCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

/**
 * Customer cancels their own booking by reference number. Server enforces
 * ownership and the cancel rule (CONFIRMED + future startTime) — any failure
 * is surfaced via the `FORBIDDEN` branch with a human-readable message.
 */
export async function cancelBooking(
  data: { referenceNumber: string }
): Promise<CancelBookingFormState> {
  const user = await requireAuth();

  const parsed = cancelBookingInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    await cancelBookingForUser({
      userId: user.id,
      referenceNumber: parsed.data.referenceNumber,
    });
    revalidatePath('/customer');
    revalidatePath('/customer/bookings');
    return {
      type: ActionResult.SUCCESS,
      data: { referenceNumber: parsed.data.referenceNumber },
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
        message: error.message,
      };
    }
    console.error('cancelBooking failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}
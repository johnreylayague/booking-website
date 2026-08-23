'use server';

import {
  getAvailableSlotsForDate,
  createBookingForUser,
  cancelBookingForUser,
} from '@/services/booking-service';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes-paths';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { TimeSlot } from '@/services/booking-service';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  bookCourtSchema,
  BookCourtFormState,
} from '@/app/(public)/courts/[id]/_schemas/booking-schema';
import {
  cancelBookingInputSchema,
  CancelBookingFormState,
} from '@/app/(protected)/customer/_schemas/cancel-booking-schema';
import { ActionResult } from '@/utils/action-result';
import { requireAuth } from '@/actions/auth-actions';

export async function getAvailableSlots(
  courtId: number,
  dateStr: string
): Promise<TimeSlot[]> {
  return getAvailableSlotsForDate(courtId, dateStr);
}

export async function bookCourt(data: {
  courtId: number;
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
  // throw new Error('TEST: simulated unauthorized');   // hits UNAUTHORIZED branch
  // throw new Error('TEST: simulated missing permission'); // hits FORBIDDEN branch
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

  const result = await createBookingForUser({
    permissionKey: PERMISSIONS.BOOKINGS_CREATE,
    courtId: parsed.data.courtId,
    date: parsed.data.date,
    startTime: parsed.data.startTime,
    endTime: parsed.data.endTime,
    subtotal: parsed.data.subtotal,
    convenienceFee: parsed.data.convenienceFee,
    total: parsed.data.total,
    paymentMethod: parsed.data.paymentMethod,
    idempotencyKey: parsed.data.idempotencyKey,
  });

  if (result.type === ActionResult.SUCCESS) {
    return {
      type: ActionResult.SUCCESS,
      data: { referenceNumber: result.data.referenceNumber },
      message: 'Booking confirmed.',
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: result.message,
    };
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: result.message,
    };
  }
  if (result.type === ActionResult.NOT_FOUND) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: result.message,
    };
  }
  console.error('bookCourt failed:', result.message);
  return { type: ActionResult.UNEXPECTED, data: null, message: result.message };
}

/**
 * Customer cancels their own booking by reference number. Server enforces
 * ownership and the cancel rule (CONFIRMED + future startTime) — any failure
 * is surfaced via the `FORBIDDEN` branch with a human-readable message.
 */
export async function cancelBooking(data: {
  referenceNumber: string;
}): Promise<CancelBookingFormState> {
  const user = await requireAuth();

  const parsed = cancelBookingInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const result = await cancelBookingForUser({
    userId: user.id,
    referenceNumber: parsed.data.referenceNumber,
  });

  if (result.type === ActionResult.SUCCESS) {
    revalidatePath(ROUTES.CUSTOMER_HOME);
    revalidatePath(ROUTES.CUSTOMER_BOOKINGS);
    return {
      type: ActionResult.SUCCESS,
      data: { referenceNumber: parsed.data.referenceNumber },
      message: 'Booking cancelled.',
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: result.message,
    };
  }
  if (result.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: result.message,
    };
  }
  if (result.type === ActionResult.NOT_FOUND) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: result.message,
    };
  }
  console.error('cancelBooking failed:', result.message);
  return { type: ActionResult.UNEXPECTED, data: null, message: result.message };
}

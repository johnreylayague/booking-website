'use server';

import { revalidatePath } from 'next/cache';
import {
  checkInBooking,
  markNoShow,
  getCashierBookingsPage,
} from '@/services/booking-service';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import { requireAuth } from '@/actions/auth-actions';
import type {
  CashierBookingRowDTO,
  CashierRowStatus,
} from '@/lib/dto/booking';

type WriteResult =
  | { type: typeof ActionResult.SUCCESS; referenceNumber: string }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getCashierBookingsAction(params: {
  date: string;
  search?: string;
  status: CashierRowStatus | 'all';
  page: number;
  pageSize: number;
}): Promise<{
  items: CashierBookingRowDTO[];
  total: number;
  totalPages: number;
}> {
  await requireAuth();
  try {
    return await getCashierBookingsPage(params);
  } catch (error) {
    console.error('Failed to fetch cashier bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}

export async function checkInBookingAction(input: {
  referenceNumber: string;
  userId: string;
}): Promise<WriteResult> {
  try {
    const updated = await checkInBooking({
      userId: input.userId,
      referenceNumber: input.referenceNumber,
    });
    revalidatePath('/booking/list');
    return {
      type: ActionResult.SUCCESS,
      referenceNumber: updated.referenceNumber,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: error.message };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: error.message };
    }
    console.error('checkInBookingAction failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function markBookingNoShowAction(input: {
  referenceNumber: string;
  userId: string;
}): Promise<WriteResult> {
  try {
    const updated = await markNoShow({
      userId: input.userId,
      referenceNumber: input.referenceNumber,
    });
    revalidatePath('/booking/list');
    return {
      type: ActionResult.SUCCESS,
      referenceNumber: updated.referenceNumber,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: error.message };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: error.message };
    }
    console.error('markBookingNoShowAction failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

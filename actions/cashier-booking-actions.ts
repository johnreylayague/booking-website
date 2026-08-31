'use server';
// NOTE: explicit divergence from function-author §4 — no requireAuth() because the
// cashier page is public by spec. UNAUTHORIZED / FORBIDDEN branches are not returned
// by any cashier action. Client handlers simplify to SUCCESS / VALIDATION / CONFLICT / UNEXPECTED.

import 'server-only';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import {
  checkInBooking,
  markNoShow,
  getCashierBookingsPage,
  getCashierFilterFacets,
  getOutOfRangeUpcomingCount,
} from '@/services/booking-service';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';
import type { CashierBookingRowDTO, CashierRowStatus } from '@/types/booking';
import {
  createCashierBookingInputSchema,
  searchCustomerInputSchema,
  createWalkInProfileSchema,
  type CreateCashierBookingInput,
  type CreateCashierBookingResult,
  type CreateWalkInProfileResult,
} from '@/app/(protected)/cashier/pos/_schemas/cashier-booking-schema';
import { todayYmdPht } from '@/utils/date-format';
import { type CashierFilterFacets } from '@/services/booking-service';
import {
  searchCustomersForCashier as searchCustomersForCashierData,
  listTopCustomersForCashier as listTopCustomersForCashierData,
  findWalkinsGroup,
  createWalkInProfileRecord,
  createCashierBookingRecord,
  findBookingByIdempotencyKey,
} from '@/data/cashier-booking-dto';

export async function searchCustomersForCashier(input: unknown): Promise<{
  items: {
    id: number;
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    email: string | null;
    groupSlug: 'customers' | 'walkins';
  }[];
}> {
  const parsed = searchCustomerInputSchema.safeParse(input);
  if (!parsed.success) return { items: [] };

  try {
    const rows = await searchCustomersForCashierData(parsed.data.q);
    return { items: rows };
  } catch (error) {
    console.error('searchCustomersForCashier failed:', error);
    return { items: [] };
  }
}

export async function listTopCustomersForCashier(): Promise<{
  items: {
    id: number;
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    email: string | null;
    groupSlug: 'customers' | 'walkins';
  }[];
}> {
  try {
    const rows = await listTopCustomersForCashierData();
    return { items: rows };
  } catch (error) {
    console.error('listTopCustomersForCashier failed:', error);
    return { items: [] };
  }
}

export async function createWalkInProfile(
  input: unknown
): Promise<CreateWalkInProfileResult> {
  const parsed = createWalkInProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const walkinsGroup = await findWalkinsGroup();
    if (!walkinsGroup) {
      console.error('createWalkInProfile failed: walkins group not seeded');
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message: 'Walk-in group is not configured.',
      };
    }

    const created = await createWalkInProfileRecord(
      parsed.data.fullName,
      parsed.data.phoneNumber || null,
      walkinsGroup.id
    );
    return {
      type: ActionResult.SUCCESS,
      data: created,
      message: 'Walk-in profile created.',
    };
  } catch (error) {
    console.error('createWalkInProfile failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function createCashierBooking(
  input: CreateCashierBookingInput
): Promise<CreateCashierBookingResult> {
  const parsed = createCashierBookingInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  // Enforce "today only" — cashier flow does not support future-day bookings
  const todayStr = todayYmdPht();
  if (parsed.data.date !== todayStr) {
    return {
      type: ActionResult.VALIDATION,
      message:
        "This booking is for a past or future date. Please select today's hours.",
      errors: { date: ['Date must be today'] },
    };
  }

  let result: import('@/data/cashier-booking-dto').CreateCashierBookingResult;

  try {
    result = await createCashierBookingRecord({
      courtUuid: parsed.data.courtUuid,
      profileId: parsed.data.profileId,
      date: parsed.data.date,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      paymentMethod: parsed.data.paymentMethod,
      cashTendered: parsed.data.cashTendered,
      paymentReference: parsed.data.paymentReference,
      idempotencyKey: parsed.data.idempotencyKey,
    });
  } catch (error) {
    // Idempotency replay — unique constraint on idempotencyKey
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      const existing = await findBookingByIdempotencyKey(
        parsed.data.idempotencyKey
      );
      if (existing) {
        return {
          type: ActionResult.SUCCESS,
          data: {
            referenceNumber: existing.referenceNumber,
            uuid: existing.id,
            total: existing.total,
          },
          message: 'Booking confirmed.',
        };
      }
    }
    console.error('createCashierBooking failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }

  if (result.kind === 'NOT_FOUND') {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Court or customer not found.',
    };
  }
  if (result.kind === 'CONFLICT') {
    return {
      type: ActionResult.CONFLICT,
      message: 'Some hours were just booked. Please pick again.',
      errors: { conflictingHours: result.conflictingHours },
    };
  }
  if (result.kind === 'INSUFFICIENT_CASH') {
    return {
      type: ActionResult.VALIDATION,
      message: 'Cash tendered is less than the booking total.',
      errors: {
        cashTendered: [`Must be at least ₱${result.total.toFixed(2)}`],
      },
    };
  }
  if (result.kind === 'OUT_OF_HOURS') {
    const message = result.isOhMissing
      ? 'No operating hours are configured for this court today.'
      : result.isOhClosed
        ? 'This court is closed today.'
        : (() => {
            const hours = result.oh!.availableHours;
            const first = hours[0] ?? 0;
            const last = hours[hours.length - 1] ?? 0;
            return `Bookings must be within operating hours (${String(first).padStart(2, '0')}:00–${String(last + 1).padStart(2, '0')}:00).`;
          })();
    return { type: ActionResult.OUT_OF_HOURS, message };
  }
  if (result.kind === 'INVALID_DURATION') {
    return {
      type: ActionResult.VALIDATION,
      message: 'Start and end time cannot be the same hour.',
      errors: { endTime: ['End time must be later than start time'] },
    };
  }

  revalidatePath('/booking');
  const booking = result.kind === 'OK' ? result.booking : null;
  if (!booking) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Booking creation failed unexpectedly.',
    };
  }
  return {
    type: ActionResult.SUCCESS,
    data: {
      referenceNumber: booking.referenceNumber,
      uuid: booking.id,
      total: booking.total,
    },
    message: 'Booking confirmed.',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier bookings list (paginated)
// ─────────────────────────────────────────────────────────────────────────────

export async function getCashierBookingsAction(params: {
  date: string;
  dateFrom?: string;
  search?: string;
  status: CashierRowStatus | 'all';
  statuses?: BookingStatus[];
  channel?: 'online' | 'walkin';
  courtIds?: number[];
  page: number;
  pageSize: number;
}): Promise<{
  items: CashierBookingRowDTO[];
  total: number;
  totalPages: number;
}> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  const result = await getCashierBookingsPage(params);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch cashier bookings:', result.message);
  return { items: [], total: 0, totalPages: 0 };
}

export async function getCashierFilterFacetsAction(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: CashierRowStatus | 'all';
}): Promise<CashierFilterFacets> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  const EMPTY_FACETS: CashierFilterFacets = {
    channel: { online: 0, walkin: 0 },
    status: {
      CONFIRMED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
      REFUNDED: 0,
      CHECKED_IN: 0,
      NO_SHOW: 0,
    },
    courts: [],
  };
  const result = await getCashierFilterFacets(params);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch cashier filter facets:', result.message);
  return EMPTY_FACETS;
}

export async function getOutOfRangeUpcomingCountAction(params: {
  today: string;
  dateFrom: string;
  dateTo: string;
}): Promise<number> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  const result = await getOutOfRangeUpcomingCount(params);
  if (result.type === ActionResult.SUCCESS) {
    return result.data;
  }
  console.error('Failed to fetch out-of-range upcoming count:', result.message);
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier write actions (check-in, no-show)
// ─────────────────────────────────────────────────────────────────────────────

type WriteResult =
  | SuccessResult<{ referenceNumber: string }>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function checkInBookingAction(input: {
  referenceNumber: string;
}): Promise<WriteResult> {
  const updated = await checkInBooking({
    referenceNumber: input.referenceNumber,
  });
  if (updated.type === ActionResult.SUCCESS) {
    revalidatePath('/booking/list');
    return {
      type: ActionResult.SUCCESS,
      data: { referenceNumber: updated.data.referenceNumber },
      message: 'Booking checked in.',
    };
  }
  if (updated.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: updated.message,
    };
  }
  if (updated.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: updated.message,
    };
  }
  if (updated.type === ActionResult.NOT_FOUND) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: updated.message,
    };
  }
  console.error('checkInBookingAction failed:', updated.message);
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message: updated.message,
  };
}

export async function markBookingNoShowAction(input: {
  referenceNumber: string;
}): Promise<WriteResult> {
  const updated = await markNoShow({
    referenceNumber: input.referenceNumber,
  });
  if (updated.type === ActionResult.SUCCESS) {
    revalidatePath('/booking/list');
    return {
      type: ActionResult.SUCCESS,
      data: { referenceNumber: updated.data.referenceNumber },
      message: 'Booking marked as no-show.',
    };
  }
  if (updated.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: updated.message,
    };
  }
  if (updated.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: updated.message,
    };
  }
  if (updated.type === ActionResult.NOT_FOUND) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: updated.message,
    };
  }
  console.error('markBookingNoShowAction failed:', updated.message);
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message: updated.message,
  };
}

'use server';
// NOTE: explicit divergence from function-author §4 — no requireAuth() because the
// cashier page is public by spec. UNAUTHORIZED / FORBIDDEN branches are not returned
// by any cashier action. Client handlers simplify to SUCCESS / VALIDATION / CONFLICT / UNEXPECTED.

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import {
  checkInBooking,
  markNoShow,
  getCashierBookingsPage,
  getCashierFilterFacets,
  getOutOfRangeUpcomingCount,
} from '@/services/booking-service';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import type {
  CashierBookingRowDTO,
  CashierRowStatus,
} from '@/data/booking';
import {
  createCashierBookingInputSchema,
  searchCustomerInputSchema,
  createWalkInProfileSchema,
  type CreateCashierBookingInput,
  type CreateCashierBookingResult,
  type CreateWalkInProfileResult,
} from '@/app/(protected)/cashier/pos/_schema/cashier-booking-schema';
import {
  isWithinOperatingHours,
  getHourPhtFromTime,
  getDayOfWeekPht,
  parsePhtTimeOfDay,
} from '@/lib/utils/operating-hours-pht';
import { getYmdPht } from '@/lib/utils/date-pht';
import { getAvailableHoursForPhtDay } from '@/data/availability-dto';

export async function searchCustomersForCashier(
  input: unknown
): Promise<{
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
    const rows = await prisma.profile.findMany({
      where: {
        group: { slug: { in: ['customers', 'walkins'] } },
        OR: [
          { fullName: { contains: parsed.data.q } },
          { phoneNumber: { contains: parsed.data.q } },
        ],
      },
      include: { group: { select: { slug: true } } },
      take: 10,
      orderBy: { fullName: 'asc' },
    });

    return {
      items: rows
        .filter((r) => r.group !== null)
        .map((r) => ({
          id: r.id,
          uuid: r.uuid,
          fullName: r.fullName,
          phoneNumber: r.phoneNumber,
          email: r.email,
          groupSlug: r.group!.slug as 'customers' | 'walkins',
        })),
    };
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
    const rows = await prisma.profile.findMany({
      where: { group: { slug: { in: ['customers', 'walkins'] } } },
      include: {
        group: { select: { slug: true } },
        bookings: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
      },
      orderBy: { fullName: 'asc' },
      take: 25,
    });

    rows.sort((a, b) => {
      const at = a.bookings[0]?.createdAt?.getTime() ?? 0;
      const bt = b.bookings[0]?.createdAt?.getTime() ?? 0;
      return bt - at || a.fullName.localeCompare(b.fullName);
    });

    return {
      items: rows.slice(0, 5).map((r) => ({
        id: r.id,
        uuid: r.uuid,
        fullName: r.fullName,
        phoneNumber: r.phoneNumber,
        email: r.email,
        groupSlug: r.group!.slug as 'customers' | 'walkins',
      })),
    };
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
    const walkinsGroup = await prisma.group.findUnique({
      where: { slug: 'walkins' },
      select: { id: true },
    });
    if (!walkinsGroup) {
      console.error('createWalkInProfile failed: walkins group not seeded');
      return { type: ActionResult.UNEXPECTED, message: 'Walk-in group is not configured.' };
    }

    const created = await prisma.profile.create({
      data: {
        fullName: parsed.data.fullName,
        phoneNumber: parsed.data.phoneNumber || null,
        groupId: walkinsGroup.id,
      },
      select: { id: true, uuid: true, fullName: true, phoneNumber: true },
    });
    return { type: ActionResult.SUCCESS, profile: created };
  } catch (error) {
    console.error('createWalkInProfile failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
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

  try {
    // Enforce "today only" — cashier flow does not support future-day bookings
    const todayStr = getYmdPht(new Date());
    if (parsed.data.date !== todayStr) {
      return {
        type: ActionResult.VALIDATION,
        message: "This booking is for a past or future date. Please select today's hours.",
        errors: { date: ['Date must be today'] },
      };
    }

    const result = await prisma.$transaction(async (tx) => {
      const court = await tx.court.findUnique({
        where: { uuid: parsed.data.courtUuid },
        select: { id: true, pricePerHour: true },
      });
      if (!court) {
        return { kind: 'NOT_FOUND' as const };
      }

      const profile = await tx.profile.findUnique({
        where: { id: parsed.data.profileId },
        select: { id: true },
      });
      if (!profile) {
        return { kind: 'NOT_FOUND' as const };
      }

      // Operating-hours guard (PHT day/hour).
      const st = parsePhtTimeOfDay(parsed.data.startTime);
      const et = parsePhtTimeOfDay(parsed.data.endTime);
      const dateObj = new Date(`${parsed.data.date}T00:00:00+08:00`);
      const phtDayOfWeek = getDayOfWeekPht(dateObj);
      const oh = await getAvailableHoursForPhtDay(court.id, phtDayOfWeek);
      const startH = getHourPhtFromTime(st);
      const endH = getHourPhtFromTime(et);
      const isOhMissing = !oh;
      const isOhClosed = oh?.closed ?? false;
      const isOutsideRange = oh ? !isWithinOperatingHours(oh, startH, endH) : false;
      if (isOhMissing || isOhClosed || isOutsideRange) {
        return { kind: 'OUT_OF_HOURS' as const, isOhMissing, isOhClosed, oh };
      }

      // Derive duration server-side from startTime/endTime rather than
      // trusting the client's `duration` field — protects against the
      // legacy bug where legacy rows stored duration=1 even for multi-hour
      // bookings.
      //
      // Wrap-aware: a 23:00→00:00 booking crosses midnight, so a naive
      // `endH - startH` produces -23 (and a -₱11,500 total). The modulo-24
      // formula converts negatives to their positive wrap equivalents
      // (e.g. -23 + 24 = 1). The raw-diff === 0 guard catches same-hour
      // bookings (start == end) which are always zero-duration and invalid.
      // Matches the display formula at `data/booking-dto.ts:340` so stored
      // and rendered duration agree.
      const rawDiff = endH - startH;
      if (rawDiff === 0) {
        return { kind: 'INVALID_DURATION' as const };
      }
      const derivedDuration = ((endH - startH) + 24) % 24;

      // Re-validate availability. Prisma 7.8 with @db.Date requires a full
      // ISO-8601 DateTime — build one at UTC midnight of the literal day so
      // MySQL DATE stores '2026-08-12' verbatim (no host-TZ shift).
      const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
      const startTime = st;
      const endTime = et;

      const overlaps = await tx.booking.findMany({
        where: {
          courtId: court.id,
          date,
          // CHECKED_IN bookings still occupy the slot and must reject
          // overlap — exclude CANCELLED / REFUNDED / NO_SHOW only.
          status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
        select: { startTime: true, endTime: true },
      });

      if (overlaps.length > 0) {
        // PHT-anchored hours (stored values; embedded hour is the PHT hour).
        const conflictingHours = overlaps.flatMap((o) => {
          const s = getHourPhtFromTime(o.startTime);
          const e = getHourPhtFromTime(o.endTime);
          return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
        });
        return { kind: 'CONFLICT' as const, conflictingHours };
      }

      // Generate reference number
      const year = Number(parsed.data.date.slice(0, 4));
      const seq = await tx.referenceSequence.upsert({
        where: { year },
        create: { year, lastSeq: BigInt(1) },
        update: { lastSeq: { increment: BigInt(1) } },
      });
      const referenceNumber = `BK-${year}-${String(seq.lastSeq).padStart(6, '0')}`;

      const subtotal = Number(court.pricePerHour) * derivedDuration;
      const convenienceFee = 0;     // cashier flow: no online convenience fee
      const total = subtotal + convenienceFee;

      const cashChange =
        parsed.data.paymentMethod === 'CASH' && parsed.data.cashTendered !== undefined
          ? parsed.data.cashTendered - total
          : null;

      if (
        parsed.data.paymentMethod === 'CASH' &&
        (parsed.data.cashTendered ?? 0) < total
      ) {
        return { kind: 'INSUFFICIENT_CASH' as const, total };
      }

      const booking = await tx.booking.create({
        data: {
          referenceNumber,
          idempotencyKey: parsed.data.idempotencyKey,
          profileId: profile.id,
          courtId: court.id,
          date,
          startTime,
          endTime,
          duration: derivedDuration,
          subtotal,
          convenienceFee,
          total,
          status: 'CONFIRMED',
          paymentMethod: parsed.data.paymentMethod,
          cashTendered: parsed.data.cashTendered ?? null,
          cashChange,
          paymentReference: parsed.data.paymentReference ?? null,
        },
        select: { id: true, referenceNumber: true, total: true },
      });

      return { kind: 'OK' as const, booking };
    });

    if (result.kind === 'NOT_FOUND') {
      return { type: ActionResult.UNEXPECTED, message: 'Court or customer not found.' };
    }
    if (result.kind === 'CONFLICT') {
      return {
        type: ActionResult.CONFLICT,
        message: 'Some hours were just booked. Please pick again.',
        conflictingHours: result.conflictingHours,
      };
    }
    if (result.kind === 'INSUFFICIENT_CASH') {
      return {
        type: ActionResult.VALIDATION,
        message: 'Cash tendered is less than the booking total.',
        errors: {
          cashTendered: [
            `Must be at least ₱${result.total.toFixed(2)}`,
          ],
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
              return `Bookings must be within operating hours (${pad2(first)}:00–${pad2(last + 1)}:00).`;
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
      return { type: ActionResult.UNEXPECTED, message: 'Booking creation failed unexpectedly.' };
    }
    return {
      type: ActionResult.SUCCESS,
      booking: {
        referenceNumber: booking.referenceNumber,
        uuid: booking.id,
        total: Number(booking.total),
      },
    };
  } catch (error) {
    // Idempotency replay — unique constraint on idempotencyKey
    if (error instanceof Error && 'code' in error && error.code === 'P2002') {
      const existing = await prisma.booking.findUnique({
        where: { idempotencyKey: parsed.data.idempotencyKey },
        select: { id: true, referenceNumber: true, total: true },
      });
      if (existing) {
        return {
          type: ActionResult.SUCCESS,
          booking: {
            referenceNumber: existing.referenceNumber,
            uuid: existing.id,
            total: Number(existing.total),
          },
        };
      }
    }
    console.error('createCashierBooking failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }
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
  try {
    const result = await getCashierBookingsPage(params);
    if ('type' in result && result.type !== ActionResult.SUCCESS) {
      console.error('Failed to fetch cashier bookings:', result.message);
      return { items: [], total: 0, totalPages: 0 };
    }
    if ('type' in result) {
      // RequirePermissionResult.SUCCESS — parent layout already authenticated.
      return { items: [], total: 0, totalPages: 0 };
    }
    return result;
  } catch (error) {
    console.error('Failed to fetch cashier bookings:', error);
    return { items: [], total: 0, totalPages: 0 };
  }
}

export async function getCashierFilterFacetsAction(params: {
  date: string;
  dateFrom?: string;
  dateTo?: string;
  status: CashierRowStatus | 'all';
}): Promise<import('@/data/booking-dto').CashierFilterFacets> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  try {
    const result = await getCashierFilterFacets(params);
    if ('type' in result && result.type !== ActionResult.SUCCESS) {
      console.error('Failed to fetch cashier filter facets:', result.message);
      return {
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
    }
    if ('type' in result) {
      // RequirePermissionResult.SUCCESS — parent layout already authenticated.
      return {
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
    }
    return result;
  } catch (error) {
    console.error('Failed to fetch cashier filter facets:', error);
    return {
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
  }
}

export async function getOutOfRangeUpcomingCountAction(params: {
  today: string;
  dateFrom: string;
  dateTo: string;
}): Promise<number> {
  // requireAuth() removed — shared (protected)/layout.tsx handles it
  try {
    const result = await getOutOfRangeUpcomingCount(params);
    if (
      typeof result === 'object' &&
      result !== null &&
      'type' in result &&
      result.type !== ActionResult.SUCCESS
    ) {
      console.error('Failed to fetch out-of-range upcoming count:', result.message);
      return 0;
    }
    // result is `number` or `RequirePermissionResult.SUCCESS` (the latter shouldn't reach here).
    return typeof result === 'number' ? result : 0;
  } catch (error) {
    console.error('Failed to fetch out-of-range upcoming count:', error);
    return 0;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier write actions (check-in, no-show)
// ─────────────────────────────────────────────────────────────────────────────

type WriteResult =
  | { type: typeof ActionResult.SUCCESS; referenceNumber: string }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function checkInBookingAction(input: {
  referenceNumber: string;
}): Promise<WriteResult> {
  try {
    const updated = await checkInBooking({
      referenceNumber: input.referenceNumber,
    });
    if ('type' in updated) {
      if (updated.type === ActionResult.UNAUTHORIZED) {
        return { type: ActionResult.UNAUTHORIZED, message: updated.message };
      }
      if (updated.type === ActionResult.FORBIDDEN) {
        return { type: ActionResult.FORBIDDEN, message: updated.message };
      }
      // `RequirePermissionResult.SUCCESS` shouldn't occur — parent layout already authenticated.
      return {
        type: ActionResult.UNEXPECTED,
        message: 'An error occurred. Please try again.',
      };
    }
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
}): Promise<WriteResult> {
  try {
    const updated = await markNoShow({
      referenceNumber: input.referenceNumber,
    });
    if ('type' in updated) {
      if (updated.type === ActionResult.UNAUTHORIZED) {
        return { type: ActionResult.UNAUTHORIZED, message: updated.message };
      }
      if (updated.type === ActionResult.FORBIDDEN) {
        return { type: ActionResult.FORBIDDEN, message: updated.message };
      }
      // `RequirePermissionResult.SUCCESS` shouldn't occur — parent layout already authenticated.
      return {
        type: ActionResult.UNEXPECTED,
        message: 'An error occurred. Please try again.',
      };
    }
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

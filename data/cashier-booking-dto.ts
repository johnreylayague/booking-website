import 'server-only';
import { prisma } from '@/lib/prisma';
import { ProfileChannel } from '@/prisma/generated/prisma/enums';
import { getDayOfWeekPht } from '@/utils/operating-hours-pht';
import { todayYmdPht, nowPht } from '@/utils/date-format';
import { getAvailableHoursForPhtDay } from '@/data/availability-dto';

export type CourtForClient = {
  id: number;
  uuid: string;
  venueId: number;
  name: string;
  sportTypeId: number;
  description: string | null;
  images: unknown;
  pricePerHour: number;
  amenities: unknown;
  rules: unknown;
  rating: number;
  reviewCount: number;
  location: string;
  coordinates: unknown;
  createdAt: Date;
  updatedAt: Date;
  venue: { name: string };
  sportType: { name: string };
  operatingHours: Array<{
    id: number;
    uuid: string;
    courtId: number;
    dayOfWeek: number;
    availableHours: number[];
    closed: boolean;
  }>;
};

export type BlockedSlotForClient = {
  courtId: number;
  time: Date;
};

export type ExistingBookingForClient = {
  courtId: number;
  startTime: Date;
  endTime: Date;
};

export type CashierTodaySnapshot = {
  date: string;
  dayOfWeek: number;
  courts: CourtForClient[];
  blockedSlots: BlockedSlotForClient[];
  existingBookings: ExistingBookingForClient[];
};

export async function getCashierTodaySnapshot(): Promise<CashierTodaySnapshot> {
  const now = nowPht();
  const dateStr = todayYmdPht();
  const dayOfWeek = getDayOfWeekPht(now);

  const [courts, blockedSlots, existingBookings] = await Promise.all([
    prisma.court.findMany({
      where: { operatingHours: { some: { dayOfWeek, closed: false } } },
      include: {
        venue: { select: { name: true } },
        sportType: { select: { name: true } },
        operatingHours: {
          where: { dayOfWeek },
          take: 1,
          include: { slots: { select: { hour: true } } },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.blockedSlot.findMany({
      // Prisma 7.8 with @db.Date requires a full ISO-8601 DateTime. Match
      // createCashierBooking which writes `2026-08-13` PHT as
      // `${date}T00:00:00.000Z` so the DATE column stores '2026-08-13'
      // verbatim (no host-TZ shift).
      where: { date: new Date(`${dateStr}T00:00:00.000Z`) },
      select: { courtId: true, time: true },
    }),
    prisma.booking.findMany({
      where: {
        // Same convention as createCashierBooking: write/read UTC midnight so
        // the @db.Date column stores the literal PHT day. PHT midnight would
        // shift the stored date by 1 day under non-UTC server timezones and
        // cause newly-created bookings to be invisible to /cashier/pos.
        date: new Date(`${dateStr}T00:00:00.000Z`),
        // CHECKED_IN bookings still occupy their slot and must show as
        // taken on the POS — exclude CANCELLED / REFUNDED / NO_SHOW only.
        status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
      },
      select: { courtId: true, startTime: true, endTime: true },
    }),
  ]);

  // Prisma `Decimal` columns cannot cross the Server → Client component
  // boundary in Next.js (React serialises props via the structured-clone
  // algorithm, which throws on Prisma's `Decimal` class). Coerce all
  // Decimal fields to primitive numbers so the client tree only sees
  // plain values.
  const courtsForClient = courts.map((c) => ({
    ...c,
    pricePerHour: Number(c.pricePerHour),
    rating: Number(c.rating),
    operatingHours: c.operatingHours.map((oh) => ({
      id: oh.id,
      uuid: oh.uuid,
      courtId: oh.courtId,
      dayOfWeek: oh.dayOfWeek,
      closed: oh.closed,
      // Mirror lib/operating-hours-server.ts: a closed row carries no bookable hours
      // regardless of which slot rows still exist (slot rows are not auto-cleared
      // when the admin toggles "Closed all day").
      availableHours: oh.closed
        ? []
        : oh.slots.map((s) => s.hour).sort((a, b) => a - b),
    })),
  }));

  return {
    date: dateStr,
    dayOfWeek,
    courts: courtsForClient,
    blockedSlots,
    existingBookings,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier profile searches
// ─────────────────────────────────────────────────────────────────────────────

export type CashierCustomerRow = {
  id: number;
  uuid: string;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  groupSlug: 'customers' | 'walkins';
};

export async function searchCustomersForCashier(
  q: string
): Promise<CashierCustomerRow[]> {
  const rows = await prisma.profile.findMany({
    where: {
      OR: [
        // online customers: has userId (has auth account)
        {
          userId: { not: null },
          channel: ProfileChannel.ONLINE,
          fullName: { contains: q },
        },
        // walk-ins: no userId, channel WALKIN
        {
          userId: null,
          channel: ProfileChannel.WALKIN,
          fullName: { contains: q },
        },
        // also search by phone
        {
          userId: { not: null },
          channel: ProfileChannel.ONLINE,
          phoneNumber: { contains: q },
        },
        {
          userId: null,
          channel: ProfileChannel.WALKIN,
          phoneNumber: { contains: q },
        },
      ],
    },
    take: 10,
    orderBy: { fullName: 'asc' },
  });
  return rows.map((r) => ({
    id: r.id,
    uuid: r.uuid,
    fullName: r.fullName,
    phoneNumber: r.phoneNumber,
    email: r.email,
    groupSlug: r.channel === ProfileChannel.ONLINE ? 'customers' : 'walkins',
  }));
}

export async function listTopCustomersForCashier(): Promise<
  CashierCustomerRow[]
> {
  const rows = await prisma.profile.findMany({
    where: {
      OR: [
        { userId: { not: null }, channel: ProfileChannel.ONLINE },
        { userId: null, channel: ProfileChannel.WALKIN },
      ],
    },
    include: {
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

  return rows.slice(0, 5).map((r) => ({
    id: r.id,
    uuid: r.uuid,
    fullName: r.fullName,
    phoneNumber: r.phoneNumber,
    email: r.email,
    groupSlug: r.channel === ProfileChannel.ONLINE ? 'customers' : 'walkins',
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier walk-in profile creation
// ─────────────────────────────────────────────────────────────────────────────

export type WalkInProfileCreated = {
  id: number;
  uuid: string;
  fullName: string;
  phoneNumber: string | null;
};

export async function createWalkInProfileRecord(
  fullName: string,
  phoneNumber: string | null
): Promise<WalkInProfileCreated> {
  return prisma.profile.create({
    data: {
      fullName,
      phoneNumber,
      channel: ProfileChannel.WALKIN,
    },
    select: { id: true, uuid: true, fullName: true, phoneNumber: true },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Cashier booking creation
// ─────────────────────────────────────────────────────────────────────────────

import {
  parsePhtTimeOfDay,
  getHourPhtFromTime,
  isWithinOperatingHours,
} from '@/utils/operating-hours-pht';
import type { PaymentMethod } from '@/prisma/generated/prisma/client';

type CreateCashierBookingInternal = {
  courtUuid: string;
  profileId: number;
  date: string;
  startTime: string; // 'HH:mm'
  endTime: string; // 'HH:mm'
  paymentMethod: 'CASH' | 'GCASH' | 'MAYA' | 'CARD';
  cashTendered?: number;
  paymentReference?: string;
  idempotencyKey: string;
};

export type CreateCashierBookingResult =
  | {
      kind: 'OK';
      booking: { id: string; referenceNumber: string; total: number };
    }
  | { kind: 'NOT_FOUND' }
  | {
      kind: 'OUT_OF_HOURS';
      isOhMissing: boolean;
      isOhClosed: boolean;
      oh: { availableHours: number[] } | null;
    }
  | { kind: 'INVALID_DURATION' }
  | { kind: 'CONFLICT'; conflictingHours: string[] }
  | { kind: 'INSUFFICIENT_CASH'; total: number };

export async function createCashierBookingRecord(
  input: CreateCashierBookingInternal
): Promise<CreateCashierBookingResult> {
  const {
    courtUuid,
    profileId,
    date,
    startTime,
    endTime,
    paymentMethod,
    cashTendered,
    paymentReference,
    idempotencyKey,
  } = input;

  // Parse time strings to Date objects (time-of-day, stored as @db.Time(0))
  const st = parsePhtTimeOfDay(startTime);
  const et = parsePhtTimeOfDay(endTime);
  const startH = getHourPhtFromTime(st);
  const endH = getHourPhtFromTime(et);

  const result = await prisma.$transaction(async (tx) => {
    const court = await tx.court.findUnique({
      where: { uuid: courtUuid },
      select: { id: true, pricePerHour: true },
    });
    if (!court) return { kind: 'NOT_FOUND' as const };

    const profile = await tx.profile.findUnique({
      where: { id: profileId },
      select: { id: true },
    });
    if (!profile) return { kind: 'NOT_FOUND' as const };

    const dateObj = new Date(`${date}T00:00:00+08:00`);
    const phtDayOfWeek = getDayOfWeekPht(dateObj);
    const oh = await getAvailableHoursForPhtDay(court.id, phtDayOfWeek);
    const isOhMissing = !oh;
    const isOhClosed = oh?.closed ?? false;
    const isOutsideRange = oh
      ? !isWithinOperatingHours(oh, startH, endH)
      : false;
    if (isOhMissing || isOhClosed || isOutsideRange) {
      return { kind: 'OUT_OF_HOURS' as const, isOhMissing, isOhClosed, oh };
    }

    const rawDiff = endH - startH;
    if (rawDiff === 0) return { kind: 'INVALID_DURATION' as const };
    const derivedDuration = (endH - startH + 24) % 24;

    // Prisma 7.8 @db.Date stores DATE; write UTC midnight so the literal PHT day lands
    const dateISO = new Date(`${date}T00:00:00.000Z`);
    const overlaps = await tx.booking.findMany({
      where: {
        courtId: court.id,
        date: dateISO,
        status: { in: ['CONFIRMED', 'CHECKED_IN', 'COMPLETED'] },
        startTime: { lt: et },
        endTime: { gt: st },
      },
      select: { startTime: true, endTime: true },
    });

    if (overlaps.length > 0) {
      const conflictingHours = overlaps.flatMap((o) => {
        const s = getHourPhtFromTime(o.startTime);
        const e = getHourPhtFromTime(o.endTime);
        return Array.from({ length: e - s }, (_, i) => `${s + i}:00`);
      });
      return { kind: 'CONFLICT' as const, conflictingHours };
    }

    const year = Number(date.slice(0, 4));
    const seq = await tx.referenceSequence.upsert({
      where: { year },
      create: { year, lastSeq: BigInt(1) },
      update: { lastSeq: { increment: BigInt(1) } },
    });
    const referenceNumber = `BK-${year}-${String(seq.lastSeq).padStart(6, '0')}`;

    const subtotal = Number(court.pricePerHour) * derivedDuration;
    const convenienceFee = 0;
    const total = subtotal + convenienceFee;

    const cashChange =
      paymentMethod === 'CASH' && cashTendered !== undefined
        ? cashTendered - total
        : null;

    if (paymentMethod === 'CASH' && (cashTendered ?? 0) < total) {
      return { kind: 'INSUFFICIENT_CASH' as const, total };
    }

    const booking = await tx.booking.create({
      data: {
        referenceNumber,
        idempotencyKey,
        profileId: profile.id,
        courtId: court.id,
        date: dateISO,
        startTime: st,
        endTime: et,
        duration: derivedDuration,
        subtotal,
        convenienceFee,
        total,
        status: 'CONFIRMED',
        paymentMethod: paymentMethod as PaymentMethod,
        cashTendered: cashTendered ?? null,
        cashChange,
        paymentReference: paymentReference ?? null,
      },
      select: { id: true, referenceNumber: true, total: true },
    });

    return {
      kind: 'OK' as const,
      booking: { ...booking, total: Number(booking.total) },
    };
  });

  return result;
}

export async function findBookingByIdempotencyKey(
  idempotencyKey: string
): Promise<{ id: string; referenceNumber: string; total: number } | null> {
  const row = await prisma.booking.findUnique({
    where: { idempotencyKey },
    select: { id: true, referenceNumber: true, total: true },
  });
  if (!row) return null;
  return { ...row, total: Number(row.total) };
}

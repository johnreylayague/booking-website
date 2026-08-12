import 'server-only';
import { prisma } from '@/lib/prisma';
import { getDayOfWeekPht, getYmdPht } from '@/lib/operating-hours';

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
  const now = new Date();
  const dateStr = getYmdPht(now);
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
      where: { date: new Date(`${dateStr}T00:00:00+08:00`) },
      select: { courtId: true, time: true },
    }),
    prisma.booking.findMany({
      where: {
        date: new Date(`${dateStr}T00:00:00+08:00`),
        status: { in: ['CONFIRMED', 'COMPLETED'] },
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
      availableHours: oh.slots.map((s) => s.hour).sort((a, b) => a - b),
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

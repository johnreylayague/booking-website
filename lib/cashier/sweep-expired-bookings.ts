import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { VENUE_TZ_OFFSET_MINUTES } from '@/lib/dto/booking';

/**
 * todayInVenueTz — mirrors the page.tsx local helper.
 * Returns today's date as yyyy-MM-dd in Philippine Time (UTC+8).
 */
function todayInVenueTz(): string {
  const shifted = new Date(Date.now() + VENUE_TZ_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

/**
 * Construct a UTC Date representing PHT midnight on the given yyyy-MM-dd.
 * Used as the upper bound for the "past days" sweep leg.
 */
function buildPhtMidnightUtc(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+08:00`);
}

/**
 * Mirror of the private buildStartAt in data/booking-dto.ts.
 * Constructs a UTC Date from a PHT date string (yyyy-MM-dd) and an HH:MM:SS
 * time string. PHT-anchored: endTime "22:00:00" + date "2026-08-12" =>
 * 2026-08-12T22:00:00+08:00 (UTC midnight + 22 hours = 06:00 UTC next day).
 */
function buildStartAt(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+08:00`);
}

/**
 * Format a Prisma `@db.Time(0)` JS Date back as an HH:MM:SS string.
 * Stored TIME rows are read as Date.UTC(1970, 0, 1, hh, mm, ss) — the PHT
 * hour sits in the UTC slot verbatim (the MariaDB adapter returns the
 * underlying TIME value as a UTC-interpreted Date with no TZ shift).
 */
function formatTimeOfDay(d: Date): string {
  const h = String(d.getUTCHours()).padStart(2, '0');
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  const s = String(d.getUTCSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

/**
 * Sweep any booking (CONFIRMED or CHECKED_IN) whose play window has ended
 * into NO_SHOW.
 *
 * Two legs:
 *   1. date < today  → entire day's play window is past, any endTime qualifies
 *   2. date == today AND endAt < now → today's slot already expired
 *      (filtered in JS using buildStartAt to avoid Prisma rejecting a bare
 *       "HH:MM:SS" string for a DateTime-typed @db.Time column)
 *
 * Safe to call on every page render — the queries and updateMany are
 * idempotent. No revalidatePath needed because the server component re-renders
 * and reads the updated rows in the same response.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<{
  sweptCount: number;
}> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);
  // Use PHT for the time comparison — all operating and booking times are PHT.
  const nowMs = Date.now() + VENUE_TZ_OFFSET_MINUTES * 60 * 1000;

  // Leg 1: all past-dated bookings (date < today) that haven't been swept yet
  const pastExpired = await prisma.booking.findMany({
    where: {
      date: { lt: todayDate },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true },
  });

  // Leg 2: today's bookings whose endAt has already passed.
  // Pull today's active bookings (small set) and filter in JS using buildStartAt
  // to reconstruct the full PHT-anchored endAt datetime — avoids passing a
  // bare "HH:MM:SS" string to Prisma's DateTime-typed @db.Time column filter.
  const todayActive = await prisma.booking.findMany({
    where: {
      date: todayDate,
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true, endTime: true },
  });

  const todayExpiredIds = todayActive
    .filter((b) => {
      const endAt = buildStartAt(todayYmd, formatTimeOfDay(b.endTime));
      return endAt.getTime() < nowMs;
    })
    .map((b) => b.id);

  const allIds = [...pastExpired.map((r) => r.id), ...todayExpiredIds];
  if (allIds.length === 0) return { sweptCount: 0 };

  const result = await prisma.booking.updateMany({
    where: { id: { in: allIds } },
    data: { status: BookingStatus.NO_SHOW },
  });

  if (result.count > 0) {
    console.info(
      `[cashier.sweep] Marked ${result.count} expired booking(s) as NO_SHOW`
    );
  }

  return { sweptCount: result.count };
}

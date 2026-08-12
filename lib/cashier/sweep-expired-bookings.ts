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
 * Format the current PHT time as a zero-padded HH:MM:SS string for Prisma
 * TIME comparison (MySQL TIME columns are compared lexicographically against
 * zero-padded strings — this matches the stored format of startTime/endTime).
 */
function nowPhtTimeStr(): string {
  const phtMs = Date.now() + VENUE_TZ_OFFSET_MINUTES * 60 * 1000;
  const p = new Date(phtMs);
  const h = String(p.getUTCHours()).padStart(2, '0');
  const m = String(p.getUTCMinutes()).padStart(2, '0');
  const s = String(p.getUTCSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

/**
 * Sweep any booking (CONFIRMED or CHECKED_IN) whose play window has ended
 * into NO_SHOW.
 *
 * Two legs:
 *   1. date < today  → entire day's play window is past, any endTime qualifies
 *   2. date == today AND endTime < now.time → today's slot already expired
 *
 * Safe to call on every page render — both queries and the updateMany are
 * idempotent. No revalidatePath needed because the server component re-renders
 * and reads the updated rows in the same response.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<{
  sweptCount: number;
}> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);
  const nowTimeStr = nowPhtTimeStr();

  // Leg 1: all past-dated bookings (date < today) that haven't been swept yet
  const pastExpired = await prisma.booking.findMany({
    where: {
      date: { lt: todayDate },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true },
  });

  // Leg 2: today's bookings whose end time has already passed
  const todayExpired = await prisma.booking.findMany({
    where: {
      date: todayDate,
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
      endTime: { lt: nowTimeStr },
    },
    select: { id: true },
  });

  const allExpired = [...pastExpired, ...todayExpired];
  if (allExpired.length === 0) return { sweptCount: 0 };

  const ids = allExpired.map((r) => r.id);
  const result = await prisma.booking.updateMany({
    where: { id: { in: ids } },
    data: { status: BookingStatus.NO_SHOW },
  });

  if (result.count > 0) {
    console.info(
      `[cashier.sweep] Marked ${result.count} expired booking(s) as NO_SHOW`
    );
  }

  return { sweptCount: result.count };
}

import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { VENUE_TZ_OFFSET_MINUTES } from '@/lib/dto/booking';

/**
 * todayInVenueTz — mirrors the page.tsx local helper.
 * Returns today's date as yyyy-MM-dd in Philippine Time (UTC+8).
 */
function todayInVenueTz(): string {
  // Date.now() is unreliable on this host — use new Date() instance methods instead.
  // new Date().toISOString() gives correct UTC time; extract UTC components and
  // compute the PHT date by adding the offset.
  const now = new Date();
  // Convert UTC components to PHT by adding 8h and checking for day rollover.
  // Use UTC midnight as the reference: if UTC hour < 16 (before PHT midnight),
  // the PHT date is yesterday.
  const utcHour = now.getUTCHours();
  const utcDay = now.getUTCDate();
  const utcMonth = now.getUTCMonth(); // 0-indexed
  const utcYear = now.getUTCFullYear();
  // PHT hour = (UTC hour + 8) % 24. If PHT hour < UTC hour, we rolled to the next day.
  // But here we need the PHT DATE: if UTC hour >= 16 → PHT is already next day.
  const isPhtNextDay = utcHour >= 16;
  const phtDate = isPhtNextDay ? utcDay + 1 : utcDay;
  const p = new Date(Date.UTC(utcYear, utcMonth, phtDate, 0, 0, 0, 0));
  return `${p.getUTCFullYear()}-${String(p.getUTCMonth() + 1).padStart(2, '0')}-${String(p.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Construct a UTC Date representing PHT midnight on the given yyyy-MM-dd.
 */
function buildPhtMidnightUtc(ymd: string): Date {
  return new Date(`${ymd}T00:00:00+08:00`);
}

/**
 * Construct a UTC Date from a PHT date string (yyyy-MM-dd) and an HH:MM:SS
 * time string. PHT-anchored: endTime "22:00:00" + date "2026-08-12" =>
 * 2026-08-12T22:00:00+08:00 (UTC midnight + 22 hours = 06:00 UTC next day).
 */
function buildStartAt(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+08:00`);
}

/**
 * Sweep any booking (CONFIRMED or CHECKED_IN) whose play window has ended
 * into NO_SHOW.
 *
 * Two legs:
 *   1. date < today  → entire day's play window is past, any endTime qualifies
 *   2. date == today AND endAt < now (PHT) → today's slot already expired
 *
 * Safe to call on every page render — idempotent. No revalidatePath needed
 * because the server component re-renders and reads the updated rows in the
 * same response.
 */
export async function sweepExpiredBookingsToNoShow(): Promise<{
  sweptCount: number;
}> {
  const todayYmd = todayInVenueTz(); // e.g. "2026-08-13"
  const todayDate = buildPhtMidnightUtc(todayYmd); // e.g. 2026-08-12T16:00:00.000Z

  // Leg 1: all past-dated bookings (date < today PHT midnight) that haven't
  // been swept yet. The MySQL DATE column stores PHT date (2026-08-12),
  // compared against todayDate (2026-08-12T16:00 = PHT midnight Aug 13).
  const pastExpired = await prisma.booking.findMany({
    where: {
      date: { lt: todayDate },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true },
  });

  // Leg 2: today's bookings whose endAt (PHT) has already passed.
  // Use raw SQL to match the PHT date string directly — the MySQL DATE column
  // stores PHT date (2026-08-13), not UTC. DATE_FORMAT returns the PHT date.
  // The @db.Time column stores PHT hours verbatim; getUTCHours() returns the
  // PHT hour directly — no conversion needed.
  //
  // Compute PHT "now" using Date instance methods — Date.now() is unreliable
  // on this host (returns garbage), but Date instance methods are correct.
  const nowUtc = new Date();
  const utcH = nowUtc.getUTCHours();
  const utcM = nowUtc.getUTCMinutes();
  const nowPhtHour = (utcH + 8) % 24;
  const nowPhtMinute = utcM;
  const nowPhtTimeStr = `${String(nowPhtHour).padStart(2, '0')}:${String(nowPhtMinute).padStart(2, '0')}:00`;

  const todayActiveRows = await prisma.$queryRaw<{ id: string; endTime: Date }[]>`
    SELECT id, endTime
    FROM booking
    WHERE DATE_FORMAT(date, '%Y-%m-%d') = ${todayYmd}
      AND status IN ('CONFIRMED', 'CHECKED_IN')`;

  const todayExpiredIds = todayActiveRows
    .filter((b) => {
      // Prisma @db.Time: getUTCHours() returns PHT hour directly.
      const h = b.endTime.getUTCHours();
      const m = b.endTime.getUTCMinutes();
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
      // endAt is expired if it comes before the current PHT time
      return timeStr < nowPhtTimeStr;
    })
    .map((b) => b.id);

  const allIds = [...pastExpired.map((r) => r.id), ...todayExpiredIds];
  if (allIds.length === 0) return { sweptCount: 0 };

  const result = await prisma.booking.updateMany({
    where: { id: { in: allIds } },
    data: { status: BookingStatus.NO_SHOW },
  });

  if (result.count > 0) {
    console.info(`[cashier.sweep] Marked ${result.count} expired booking(s) as NO_SHOW`);
  }

  return { sweptCount: result.count };
}

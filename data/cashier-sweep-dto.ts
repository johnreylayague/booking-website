import 'server-only';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { todayYmdPht, phtMidnight, nowHmsPht } from '@/utils/date-format';

/**
 * Map a terminal status back to the source status it should only be
 * applied to. This doubles as the race-condition guard.
 */
function expectedSourceStatus(terminal: BookingStatus): BookingStatus {
  return terminal === BookingStatus.COMPLETED
    ? BookingStatus.CHECKED_IN
    : BookingStatus.CONFIRMED;
}

/**
 * Apply a terminal status to the given booking ids, scoped to the
 * expected source status. Returns the number of rows actually updated.
 * Returns 0 without issuing SQL if `ids` is empty.
 */
async function applyTerminalStatus(
  ids: string[],
  terminal: BookingStatus
): Promise<number> {
  if (ids.length === 0) return 0;
  const result = await prisma.booking.updateMany({
    where: {
      id: { in: ids },
      status: expectedSourceStatus(terminal),
    },
    data: { status: terminal },
  });
  return result.count;
}

/**
 * Check if a Prisma `@db.Time` value (stored as a JS Date whose UTC
 * hours/minutes mirror the PHT hours/minutes) is strictly before the
 * given PHT "HH:MM:SS" string.
 */
function isPhtTimeBefore(endTime: Date, nowPhtTimeStr: string): boolean {
  const h = endTime.getUTCHours();
  const m = endTime.getUTCMinutes();
  const effectiveHour = h === 0 && m === 0 ? 24 : h;
  const timeStr = `${String(effectiveHour).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  return timeStr < nowPhtTimeStr;
}

export type SweepResult = {
  sweptToNoShow: number;
  sweptToCompleted: number;
};

/**
 * Sweep any booking whose play window has ended into a terminal status.
 *   - `CONFIRMED` past endAt   -> `NO_SHOW`
 *   - `CHECKED_IN` past endAt  -> `COMPLETED`
 *
 * Idempotent: re-running after a successful sweep returns all zeros.
 *
 * Two legs:
 *   - Leg 1: past-dated active rows (`date < today` in PHT)
 *   - Leg 2: today's active rows whose `endTime` (PHT) has already passed
 */
export async function sweepExpiredBookings(): Promise<SweepResult> {
  const todayYmd = todayYmdPht();
  const todayDate = phtMidnight(todayYmd);
  const nowPhtTimeStr = nowHmsPht();

  // ── Leg 1: past-dated active rows ───────────────────────────────────
  const pastExpired = await prisma.booking.findMany({
    where: {
      date: { lt: todayDate },
      status: { in: [BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN] },
    },
    select: { id: true, status: true },
  });
  const pastCheckedInIds = pastExpired
    .filter((b) => b.status === BookingStatus.CHECKED_IN)
    .map((b) => b.id);
  const pastConfirmedIds = pastExpired
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .map((b) => b.id);

  // ── Leg 2: today's active rows past endTime ─────────────────────────
  const todayActiveRows = await prisma.$queryRaw<
    { id: string; endTime: Date; status: BookingStatus }[]
  >`
    SELECT id, endTime, status
    FROM booking
    WHERE DATE_FORMAT(date, '%Y-%m-%d') = ${todayYmd}
      AND status IN ('CONFIRMED', 'CHECKED_IN')`;

  const todayExpiredCheckedInIds = todayActiveRows
    .filter((b) => b.status === BookingStatus.CHECKED_IN)
    .filter((b) => isPhtTimeBefore(b.endTime, nowPhtTimeStr))
    .map((b) => b.id);
  const todayExpiredConfirmedIds = todayActiveRows
    .filter((b) => b.status === BookingStatus.CONFIRMED)
    .filter((b) => isPhtTimeBefore(b.endTime, nowPhtTimeStr))
    .map((b) => b.id);

  // ── Apply transitions in parallel ───────────────────────────────────
  const [sweptToCompleted, sweptToNoShow] = await Promise.all([
    applyTerminalStatus(
      [...pastCheckedInIds, ...todayExpiredCheckedInIds],
      BookingStatus.COMPLETED
    ),
    applyTerminalStatus(
      [...pastConfirmedIds, ...todayExpiredConfirmedIds],
      BookingStatus.NO_SHOW
    ),
  ]);

  return { sweptToNoShow, sweptToCompleted };
}

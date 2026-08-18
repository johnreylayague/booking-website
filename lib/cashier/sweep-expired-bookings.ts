import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { prisma } from '@/lib/prisma';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { VENUE_TZ } from '@/constants/timezone';

/**
 * Returns today's date as yyyy-MM-dd in Philippine Time.
 */
export function todayInVenueTz(): string {
  return format(TZDate.tz(VENUE_TZ), 'yyyy-MM-dd');
}

/**
 * Construct a Date representing PHT midnight on the given yyyy-MM-dd.
 * Prisma serializes via getTime() so it works as a `date: { lt: todayDate }` arg.
 */
export function buildPhtMidnightUtc(ymd: string): Date {
  return new TZDate(`${ymd}T00:00:00`, VENUE_TZ);
}

/**
 * Statuses that the sweep can transition a booking INTO.
 * `CONFIRMED` and `CHECKED_IN` are the source statuses (pre-sweep);
 * `NO_SHOW` and `COMPLETED` are the terminal destinations.
 */
type TerminalStatus =
  | typeof BookingStatus.NO_SHOW
  | typeof BookingStatus.COMPLETED;

/**
 * Map a terminal status back to the source status it should only be
 * applied to. This doubles as the race-condition guard: if a row's
 * status changed between the findMany and the updateMany, the WHERE
 * filter excludes it instead of overwriting the new status.
 */
function expectedSourceStatus(terminal: TerminalStatus): BookingStatus {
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
  terminal: TerminalStatus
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
 * given PHT "HH:MM:SS" string. Returns true if the booking's endTime
 * has already passed.
 *
 * `00:00:00` is treated as end-of-day (24:00 wrap), NOT start-of-day. The
 * operating-hours model stores the end of the last operating hour as
 * `00:00:00` (e.g. a 23:00→00:00 booking), and a naive string comparison
 * would mark it expired as soon as the sweep runs (since every other PHT
 * time is "after midnight"). Remap to 24:00 so the comparison only
 * triggers once the actual next-day midnight has rolled past — which Leg 1
 * (past-dated rows) already handles for the next-day case anyway.
 */
function isPhtTimeBefore(
  endTime: Date,
  nowPhtTimeStr: string
): boolean {
  const h = endTime.getUTCHours();
  const m = endTime.getUTCMinutes();
  const effectiveHour = h === 0 && m === 0 ? 24 : h;
  const timeStr = `${String(effectiveHour).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  return timeStr < nowPhtTimeStr;
}

/**
 * Compute the current PHT "HH:MM:SS" string. Mirrors the existing
 * PHT-time math used in this file: `nowUtc + 8h`, mod 24 for the
 * hour, minute unchanged.
 */
export function nowPhtTimeString(): string {
  return format(TZDate.tz(VENUE_TZ), 'HH:mm:ss');
}

/**
 * Sweep any booking whose play window has ended into a terminal status.
 *   - `CONFIRMED` past endAt   -> `NO_SHOW`    (customer never arrived)
 *   - `CHECKED_IN` past endAt  -> `COMPLETED`  (customer played)
 *
 * Runs on every `/cashier/bookings` render. Idempotent: re-running
 * after a successful sweep returns all zeros because the WHERE filters
 * exclude already-terminal rows.
 *
 * Two legs:
 *   - Leg 1: past-dated rows (`date < today` in PHT)
 *   - Leg 2: today's rows whose `endTime` (PHT) has already passed
 *
 * Both legs are applied in parallel via `applyTerminalStatus`, so the
 * total DB cost is one `findMany` + one `$queryRaw` + two `updateMany`
 * (vs. the previous one `updateMany`).
 */
export async function sweepExpiredBookingsToNoShow(): Promise<{
  sweptToNoShow: number;
  sweptToCompleted: number;
}> {
  const todayYmd = todayInVenueTz();
  const todayDate = buildPhtMidnightUtc(todayYmd);
  const nowPhtTimeStr = nowPhtTimeString();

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

  const total = sweptToCompleted + sweptToNoShow;
  if (total > 0) {
    console.info(
      `[cashier.sweep] Marked ${sweptToNoShow} as NO_SHOW, ${sweptToCompleted} as COMPLETED`
    );
  }

  return { sweptToNoShow, sweptToCompleted };
}

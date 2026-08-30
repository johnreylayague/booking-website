import { TZDate } from '@date-fns/tz';
import type { TimeSlot } from '@/services/booking-service';
import { TIME_ZONE } from '@/constants/timezone';
import { nowPht } from '@/utils/date-format';

export function getEndTimeFromSelection(sorted: TimeSlot[]): string {
  if (sorted.length === 0) return '';
  const [h] = sorted[sorted.length - 1].time.split(':').map(Number);
  return `${String(h + 1).padStart(2, '0')}:00`;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The `yyyy-MM-dd` the visitor actually clicked in the calendar.
 *
 * react-day-picker renders cells from a Date's *host-local* fields, so the
 * label the visitor saw is those fields. Read them verbatim and treat them as
 * the PHT calendar day — converting the instant instead would slide the day by
 * one for visitors east or west of Manila.
 */
export function calendarCellYmd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * True when `slotTime` has already elapsed in Manila on the selected day.
 *
 * Deliberately avoids date-fns `isToday`, which answers "today" in the host
 * timezone: a visitor outside PHT made that check go false, skipping the
 * past-hour guard entirely and leaving elapsed slots clickable.
 *
 * `now` is injectable so the rule is testable without stubbing the clock.
 */
export function isSlotPastPht(
  selectedDate: Date,
  slotTime: string,
  now: Date = nowPht()
): boolean {
  const nowInPht = new TZDate(now.getTime(), TIME_ZONE);
  const todayPhtYmd = `${nowInPht.getFullYear()}-${pad(nowInPht.getMonth() + 1)}-${pad(nowInPht.getDate())}`;

  if (calendarCellYmd(selectedDate) !== todayPhtYmd) return false;

  return Number(slotTime.split(':')[0]) < nowInPht.getHours();
}

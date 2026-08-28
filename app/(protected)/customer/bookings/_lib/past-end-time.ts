import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { nowPht } from '@/utils/date-format';
import type { CustomerBookingDTO } from '@/data/booking-dto';

/** Returns true when the booking's end time has already passed in PHT. */
export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new TZDate(`${b.date}T${b.endTime}`, TIME_ZONE) < nowPht();
}

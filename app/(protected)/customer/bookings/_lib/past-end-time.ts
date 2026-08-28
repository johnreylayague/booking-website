import { nowPht } from '@/utils/date-format';
import type { CustomerBookingDTO } from '@/data/booking-dto';

/** Returns true when the booking's end time has already passed in PHT. */
export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < nowPht();
}

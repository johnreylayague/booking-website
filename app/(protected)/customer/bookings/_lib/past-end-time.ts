import type { CustomerBookingDTO } from '@/data/booking-dto';

/** Returns true when the booking's end time has already passed. */
export function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < new Date();
}

import { getCourtById } from '@/lib/queries/court';
import type { Booking } from '@/lib/types';
import { BookingCard, EMPTY_COURT } from '../page';

interface BookingCardServerProps {
  booking: Booking;
}

export async function BookingCardServer({ booking }: BookingCardServerProps) {
  const court = await getCourtById(booking.courtId);
  return <BookingCard booking={booking} court={court ?? EMPTY_COURT} />;
}

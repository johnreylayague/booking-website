import type { Booking } from '@/lib/types';
import type { CustomerBookingDTO } from '@/data/dto-types';
import { BookingCard } from './booking-card';

interface BookingCardServerProps {
  booking: Booking;
}

export function BookingCardServer({ booking }: BookingCardServerProps) {
  return <BookingCard booking={booking as unknown as CustomerBookingDTO} />;
}

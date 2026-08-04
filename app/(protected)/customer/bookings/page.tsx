import Link from 'next/link';
import { bookings as mockBookings } from '@/lib/mock-data';
import { Booking, Court, SportType } from '@/lib/types';
import { BookingCardServer } from './_components/booking-card-server';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { format } from 'date-fns';
import { CalendarIcon, ClockIcon, MapPinIcon } from 'lucide-react';

export const EMPTY_COURT: Court = {
  id: '1',
  uuid: '',
  name: '',
  sport: '' as SportType,
  venue: '',
  venueUuid: '',
  venueDbId: 0,
  sportTypeDbId: 0,
  sportTypeUuid: '',
  sportTypeName: '',
  description: '',
  images: [],
  pricePerHour: 1,
  amenities: [],
  rules: [],
  rating: 0,
  reviewCount: 0,
  location: '',
  operatingHours: [],
  coordinates: {
    lat: 0,
    lng: 0,
  },
};

export function BookingCard({
  booking,
  court,
}: {
  booking: Booking;
  court: Court;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <Link
            href={`/courts/${booking.courtId}`}
            className="font-heading font-semibold hover:underline"
          >
            {court.name || 'Unknown Court'}
          </Link>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            <span>{court.venue || 'Unknown Venue'}</span>
          </div>
        </div>
        <Badge
          variant={
            booking.status === 'upcoming'
              ? 'default'
              : booking.status === 'completed'
                ? 'secondary'
                : 'destructive'
          }
        >
          {booking.status}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div className="flex items-center gap-2">
          <CalendarIcon className="size-4 text-muted-foreground" />
          <span>{format(new Date(booking.date), 'MMM d, yyyy')}</span>
        </div>
        <div className="flex items-center gap-2">
          <ClockIcon className="size-4 text-muted-foreground" />
          <span>
            {booking.startTime} - {booking.endTime}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Reference</p>
          <p className="font-mono text-sm">{booking.referenceNumber}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Total</p>
          <p className="font-semibold">₱{booking.total.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
}

export default function BookingsPage() {
  const bookings = mockBookings;

  const userId = 'u1';
  const userBookings = bookings.filter((b: Booking) => b.userId === userId);

  const upcoming = userBookings.filter((b: Booking) => b.status === 'upcoming');
  const completed = userBookings.filter((b: Booking) => b.status === 'completed');
  const cancelled = userBookings.filter(
    (b: Booking) => b.status === 'cancelled' || b.status === 'refunded'
  );

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">My Bookings</h1>

      <Tabs defaultValue="upcoming" className="mt-6">
        <TabsList>
          <TabsTrigger value="upcoming">
            Upcoming ({upcoming.length})
          </TabsTrigger>
          <TabsTrigger value="past">Past ({completed.length})</TabsTrigger>
          <TabsTrigger value="cancelled">
            Cancelled ({cancelled.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="mt-4">
          {upcoming.length === 0 ? (
            <Empty>
              <EmptyTitle>No upcoming bookings</EmptyTitle>
              <EmptyDescription>
                Browse courts to make your first booking.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {upcoming.map((booking) => {
  return (
                <BookingCardServer key={booking.id} booking={booking} />
              );
})}
            </div>
          )}
        </TabsContent>

        <TabsContent value="past" className="mt-4">
          {completed.length === 0 ? (
            <Empty>
              <EmptyTitle>No past bookings</EmptyTitle>
              <EmptyDescription>
                Your completed bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {completed.map((booking) => {
  return (
                <BookingCardServer key={booking.id} booking={booking} />
              );
})}
            </div>
          )}
        </TabsContent>

        <TabsContent value="cancelled" className="mt-4">
          {cancelled.length === 0 ? (
            <Empty>
              <EmptyTitle>No cancelled bookings</EmptyTitle>
              <EmptyDescription>
                Any cancelled or refunded bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {cancelled.map((booking) => {
  return (
                <BookingCardServer key={booking.id} booking={booking} />
              );
})}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

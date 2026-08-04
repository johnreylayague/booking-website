import { getCustomerBookings } from '@/services/booking-service';
import type { CustomerBookingDTO } from '@/data/dto-types';
import { BookingCard } from './_components/booking-card';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';

export default async function BookingsPage() {
  const allBookings = await getCustomerBookings();

  const upcoming = allBookings.filter((b: CustomerBookingDTO) => {
    return b.status === BookingStatus.CONFIRMED;
  });
  const completed = allBookings.filter((b: CustomerBookingDTO) => {
    return b.status === BookingStatus.COMPLETED;
  });
  const cancelled = allBookings.filter((b: CustomerBookingDTO) => {
    return (
      b.status === BookingStatus.CANCELLED ||
      b.status === BookingStatus.REFUNDED
    );
  });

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
              {upcoming.map((booking: CustomerBookingDTO) => {
                return <BookingCard key={booking.id} booking={booking} />;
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
              {completed.map((booking: CustomerBookingDTO) => {
                return <BookingCard key={booking.id} booking={booking} />;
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
              {cancelled.map((booking: CustomerBookingDTO) => {
                return <BookingCard key={booking.id} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

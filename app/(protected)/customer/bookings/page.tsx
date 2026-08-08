import { getCustomerBookings } from '@/services/booking-service';
import { BookingCard } from './_components/booking-card';
import { BookingsClient } from './_components/bookings-client';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { getSessionUserDTO } from '@/data/auth';
import { findUserReviewedCourtIds } from '@/data/review-dto';

export default async function BookingsPage() {
  const user = await getSessionUserDTO();
  const allBookings = await getCustomerBookings();

  const upcoming = allBookings.filter(
    (b) => b.status === BookingStatus.CONFIRMED
  );
  const past = allBookings.filter((b) => b.status === BookingStatus.COMPLETED);
  const cancelled = allBookings.filter(
    (b) =>
      b.status === BookingStatus.CANCELLED ||
      b.status === BookingStatus.REFUNDED
  );

  let reviewedSet = new Set<number>();
  if (user) {
    const courtDbIds = [...new Set(allBookings.map((b) => b.courtDbId))];
    reviewedSet = await findUserReviewedCourtIds(user.id, courtDbIds);
  }

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">My Bookings</h1>

      <Tabs defaultValue="upcoming" className="mt-6">
        <TabsList>
          <TabsTrigger value="upcoming">
            Upcoming ({upcoming.length})
          </TabsTrigger>
          <TabsTrigger value="past">Past ({past.length})</TabsTrigger>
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
                return <BookingCard key={booking.id} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="past" className="mt-4">
          {past.length === 0 ? (
            <Empty>
              <EmptyTitle>No past bookings</EmptyTitle>
              <EmptyDescription>
                Your completed bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              <BookingsClient allBookings={past} reviewedSet={reviewedSet} />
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
                return <BookingCard key={booking.id} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

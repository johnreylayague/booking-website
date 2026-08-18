import { redirect } from 'next/navigation';
import {
  getCustomerBookingsPageData,
  type CustomerBookingsPageData,
} from '@/services/customer-booking-service';
import { ActionResult } from '@/lib/utils/action-result';
import { FORBIDDEN_PATH } from '@/constants/routes';
import { BookingCard } from './_components/booking-card';
import { BookingsClient } from './_components/bookings-client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';

export default async function BookingsPage() {
  const result = await getCustomerBookingsPageData();
  if (result.type === ActionResult.UNAUTHORIZED) {
    throw new Error(result.message);
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
  }

  if (result.type !== ActionResult.SUCCESS) {
    throw new Error('Unexpected error');
  }

  const { upcoming, past, cancelled } = result.data;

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
              <BookingsClient allBookings={past} />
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

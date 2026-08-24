import { getCustomerBookingsPageData } from '@/services/customer-booking-service';
import { ActionResult } from '@/utils/action-result';
import { BookingCard } from './_components/booking-card';
import { BookingsClient } from './_components/bookings-client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';

export default async function BookingsPage() {
  const result = await getCustomerBookingsPageData();

  // FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
  // already redirected unauthenticated/unauthorized users. The service returns
  // only SUCCESS or UNEXPECTED. Defensive throw matches the admin dashboard
  // pattern (`app/(protected)/admin/page.tsx:36-43`) so the page fails safely
  // if the service contract ever changes to return FORBIDDEN.
  if (result.type === ActionResult.FORBIDDEN) {
    throw Object.assign(new Error(result.message), {
      name: 'ForbiddenPageError',
    });
  }

  if (result.type === ActionResult.UNEXPECTED) {
    throw new Error(result.message);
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
                return <BookingCard key={booking.uuid} booking={booking} />;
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
                return <BookingCard key={booking.uuid} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

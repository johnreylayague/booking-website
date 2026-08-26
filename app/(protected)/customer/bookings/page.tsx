import { getCustomerBookingsPageData } from '@/services/customer-booking-service';
import { ActionResult } from '@/utils/action-result';
import { BookingCard } from './_components/booking-card';
import { BookingsClient } from './_components/bookings-client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';
import { AccessDenied } from '@/components/shared/error/access-denied';
import { SessionExpired } from '@/components/shared/error/session-expired';
import { UnexpectedError } from '@/components/shared/error/unexpected-error';
import { LOGIN_ROUTES } from '@/constants/routes';

const CUSTOMER_LOGIN_HREF = LOGIN_ROUTES['/customer'];

export default async function BookingsPage() {
  const result = await getCustomerBookingsPageData();

  // FORBIDDEN is unreachable here: the protected layout's `requirePageAccess`
  // already redirected unauthenticated/unauthorized users. The service returns
  // only SUCCESS or UNEXPECTED. Defensive render matches the customer dashboard
  // pattern so the page fails safely if the service contract ever changes to
  // return FORBIDDEN.
  if (result.type === ActionResult.FORBIDDEN) {
    return <AccessDenied />;
  }

  if (result.type === ActionResult.UNEXPECTED) {
    return <UnexpectedError message={result.message} />;
  }

  if (result.type === ActionResult.UNAUTHORIZED) {
    return <SessionExpired loginHref={CUSTOMER_LOGIN_HREF} />;
  }

  const { upcoming, checkedIn, completed, cancelled, noShow } = result.data;
  console.log(result.data);
  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">My Bookings</h1>

      <Tabs defaultValue="upcoming" className="mt-6">
        <TabsList>
          <TabsTrigger value="upcoming">
            Upcoming ({upcoming.length})
          </TabsTrigger>
          <TabsTrigger value="checked-in">
            Checked-in ({checkedIn.length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            Completed ({completed.length})
          </TabsTrigger>
          <TabsTrigger value="cancelled">
            Cancelled ({cancelled.length})
          </TabsTrigger>
          <TabsTrigger value="no-show">No-show ({noShow.length})</TabsTrigger>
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

        <TabsContent value="checked-in" className="mt-4">
          {checkedIn.length === 0 ? (
            <Empty>
              <EmptyTitle>No active check-ins</EmptyTitle>
              <EmptyDescription>
                Bookings you&apos;ve checked in for will appear here while the
                play window is open.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {checkedIn.map((booking) => {
                return <BookingCard key={booking.uuid} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="completed" className="mt-4">
          {completed.length === 0 ? (
            <Empty>
              <EmptyTitle>No completed bookings</EmptyTitle>
              <EmptyDescription>
                Your completed bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              <BookingsClient allBookings={completed} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="cancelled" className="mt-4">
          {cancelled.length === 0 ? (
            <Empty>
              <EmptyTitle>No cancelled bookings</EmptyTitle>
              <EmptyDescription>
                Any cancelled bookings will appear here.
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

        <TabsContent value="no-show" className="mt-4">
          {noShow.length === 0 ? (
            <Empty>
              <EmptyTitle>No no-show bookings</EmptyTitle>
              <EmptyDescription>
                Bookings you didn&apos;t check in for will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {noShow.map((booking) => {
                return <BookingCard key={booking.uuid} booking={booking} />;
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

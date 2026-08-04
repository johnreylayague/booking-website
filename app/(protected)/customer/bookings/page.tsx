import { getCustomerBookingsByTab } from '@/services/booking-service';
import { BookingCard } from './_components/booking-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Empty, EmptyTitle, EmptyDescription } from '@/components/ui/empty';

type TabValue = 'upcoming' | 'past' | 'cancelled';

const VALID_TABS: TabValue[] = ['upcoming', 'past', 'cancelled'];

interface BookingsPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function BookingsPage({ searchParams }: BookingsPageProps) {
  const { tab } = await searchParams;
  const activeTab: TabValue = VALID_TABS.includes(tab as TabValue) ? (tab as TabValue) : 'upcoming';

  const bookings = await getCustomerBookingsByTab(activeTab);

  return (
    <div className="container py-8">
      <h1 className="font-heading text-2xl font-bold">My Bookings</h1>

      <Tabs defaultValue={activeTab} className="mt-6">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="past">Past</TabsTrigger>
          <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="mt-4">
          {activeTab !== 'upcoming' ? null : bookings.length === 0 ? (
            <Empty>
              <EmptyTitle>No upcoming bookings</EmptyTitle>
              <EmptyDescription>
                Browse courts to make your first booking.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => {
  return (
                <BookingCard key={booking.id} booking={booking} />
              );
})}
            </div>
          )}
        </TabsContent>

        <TabsContent value="past" className="mt-4">
          {activeTab !== 'past' ? null : bookings.length === 0 ? (
            <Empty>
              <EmptyTitle>No past bookings</EmptyTitle>
              <EmptyDescription>
                Your completed bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => {
  return (
                <BookingCard key={booking.id} booking={booking} />
              );
})}
            </div>
          )}
        </TabsContent>

        <TabsContent value="cancelled" className="mt-4">
          {activeTab !== 'cancelled' ? null : bookings.length === 0 ? (
            <Empty>
              <EmptyTitle>No cancelled bookings</EmptyTitle>
              <EmptyDescription>
                Any cancelled or refunded bookings will appear here.
              </EmptyDescription>
            </Empty>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => {
  return (
                <BookingCard key={booking.id} booking={booking} />
              );
})}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

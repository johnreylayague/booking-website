import { Badge } from '@/components/ui/badge';
import type { CashierBookingRowDTO } from '@/types/booking';

// Same channel-badge vocabulary as BookingsTabsClient (cashier/bookings/
// _components/bookings-tabs-client.tsx:61-75) — the two pages render
// channel the same way, so the cashiers' eyes don't have to relearn.
export function ChannelBadge({
  channel,
}: {
  channel: CashierBookingRowDTO['channel'];
}) {
  const isOnline = channel === 'online';
  return (
    <Badge
      variant="default"
      className={
        isOnline
          ? 'bg-scoreboard-blue text-bone hover:bg-scoreboard-blue/90'
          : 'bg-oxblood text-bone hover:bg-oxblood/90'
      }
    >
      {isOnline ? 'Online' : 'Walk-in'}
    </Badge>
  );
}

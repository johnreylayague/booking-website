import { Badge } from '@/components/ui/badge';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

export function StatusBadge({ status }: { status: BookingStatus }) {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return <Badge variant="default">Confirmed</Badge>;
    case BookingStatus.CHECKED_IN:
      return <Badge variant="default">Checked In</Badge>;
    case BookingStatus.NO_SHOW:
      return <Badge variant="destructive">No Show</Badge>;
    case BookingStatus.CANCELLED:
      return <Badge variant="secondary">Cancelled</Badge>;
    case BookingStatus.REFUNDED:
      return <Badge variant="secondary">Refunded</Badge>;
    case BookingStatus.COMPLETED:
      return <Badge variant="secondary">Completed</Badge>;
  }
}

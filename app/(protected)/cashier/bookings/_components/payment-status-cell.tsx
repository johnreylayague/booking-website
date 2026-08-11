import { Badge } from '@/components/ui/badge';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { PaymentMethod } from '@/prisma/generated/prisma/enums';

interface PaymentStatusCellProps {
  status: BookingStatus;
  paymentMethod: PaymentMethod | null;
}

/** Derive a human-readable "paid" label from booking status + payment method. */
export function PaymentStatusCell({ status, paymentMethod }: PaymentStatusCellProps) {
  switch (status) {
    case BookingStatus.CONFIRMED:
    case BookingStatus.CHECKED_IN:
    case BookingStatus.COMPLETED:
      return (
        <Badge variant="default" className="bg-green-600 hover:bg-green-700">
          {paymentMethod ?? '—'}
        </Badge>
      );
    case BookingStatus.CANCELLED:
      return <Badge variant="secondary">Cancelled</Badge>;
    case BookingStatus.REFUNDED:
      return <Badge variant="secondary">Refunded</Badge>;
    case BookingStatus.NO_SHOW:
      return <Badge variant="outline">No Show</Badge>;
  }
}

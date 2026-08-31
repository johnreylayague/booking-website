import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { TableCell, TableRow } from '@/components/ui/table';
import { PaymentStatusCell } from '../../bookings/_components/payment-status-cell';
import { formatPeso } from '@/utils/date-format';
import type { CashierBookingRowDTO } from '@/types/booking';
import { StatusBadge } from './status-badge';
import { ChannelBadge } from './channel-badge';

export function RevenueRow({ b }: { b: CashierBookingRowDTO }) {
  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{b.referenceNumber}</TableCell>
      <TableCell>{format(new TZDate(b.date, TIME_ZONE), 'MMM d')}</TableCell>
      <TableCell>
        {b.startTime} – {b.endTime}
      </TableCell>
      <TableCell>{b.customerName}</TableCell>
      <TableCell>
        <ChannelBadge channel={b.channel} />
      </TableCell>
      <TableCell>
        {b.courtName}
        <div className="text-xs text-muted-foreground">{b.courtVenue}</div>
      </TableCell>
      <TableCell>{b.duration}h</TableCell>
      <TableCell>₱{formatPeso(b.subtotal)}</TableCell>
      <TableCell>₱{formatPeso(b.convenienceFee)}</TableCell>
      <TableCell className="font-semibold">₱{formatPeso(b.total)}</TableCell>
      <TableCell>
        <PaymentStatusCell status={b.status} paymentMethod={b.paymentMethod} />
      </TableCell>
      <TableCell>
        <StatusBadge status={b.status} />
      </TableCell>
    </TableRow>
  );
}

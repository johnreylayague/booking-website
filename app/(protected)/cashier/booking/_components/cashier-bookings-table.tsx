import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierBookingRowDTO } from '@/lib/dto/booking';
import { CheckInButton } from './check-in-button';
import { NoShowButton } from './no-show-button';
import { TimeLeftCell } from './time-left-cell';

function StatusBadge({ status }: { status: BookingStatus }) {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return <Badge variant="default">Upcoming</Badge>;
    case BookingStatus.CHECKED_IN:
      return <Badge variant="default">Checked In</Badge>;
    case BookingStatus.NO_SHOW:
      return <Badge variant="destructive">No Show · Locked</Badge>;
    case BookingStatus.CANCELLED:
      return <Badge variant="secondary">Cancelled</Badge>;
    case BookingStatus.REFUNDED:
      return <Badge variant="secondary">Refunded</Badge>;
    case BookingStatus.COMPLETED:
      return <Badge variant="secondary">Completed</Badge>;
  }
}

export function CashierBookingsTable({
  bookings,
  readOnly,
}: {
  bookings: CashierBookingRowDTO[];
  readOnly?: boolean;
}) {
  if (bookings.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No bookings found for this date.
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Reference</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Time</TableHead>
          <TableHead>Slot</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Contact</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Court</TableHead>
          <TableHead>Hours</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Payment</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bookings.map((b) => {
          return (
            <TableRow key={b.id}>
              <TableCell className="font-mono text-xs">
                {b.referenceNumber}
              </TableCell>
              <TableCell>{format(new Date(b.date), 'MMM d, yyyy')}</TableCell>
              <TableCell>
                {b.startTime} – {b.endTime}
              </TableCell>
              <TableCell>
                {b.startTime}–{b.endTime}
              </TableCell>
              <TableCell>{b.customerName}</TableCell>
              <TableCell>{b.customerPhone ?? 'N/A'}</TableCell>
              <TableCell className="text-xs">{b.customerEmail}</TableCell>
              <TableCell>
                {b.courtName}
                <div className="text-xs text-muted-foreground">
                  {b.courtVenue}
                </div>
              </TableCell>
              <TableCell>{b.duration}</TableCell>
              <TableCell>₱{b.total.toLocaleString()}</TableCell>
              <TableCell>{b.paymentMethod ?? 'N/A'}</TableCell>
              <TableCell>
                <StatusBadge status={b.status} />
              </TableCell>
              <TableCell className="text-right">
                {readOnly ? (
                  <StatusBadge status={b.status} />
                ) : b.status === BookingStatus.CONFIRMED ? (
                  <div className="flex justify-end gap-2">
                    <CheckInButton
                      referenceNumber={b.referenceNumber}
                      startAt={b.startAt}
                      endAt={b.endAt}
                    />
                    <NoShowButton referenceNumber={b.referenceNumber} />
                  </div>
                ) : b.status === BookingStatus.CHECKED_IN && b.checkedInAt ? (
                  <TimeLeftCell endAt={b.endAt} checkedInAt={b.checkedInAt} />
                ) : null}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

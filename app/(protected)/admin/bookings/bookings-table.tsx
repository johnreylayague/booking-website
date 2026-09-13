'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { EyeIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { AdminBookingDetailDTO } from '@/types/booking';
import { formatPeso } from '@/utils/date-format';
import { getStatusBadgeVariant } from '../_lib/status-badge';

function BookingDetailsDialog({ booking }: { booking: AdminBookingDetailDTO }) {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Booking Details - {booking.referenceNumber}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Reference</p>
            <p className="font-medium">{booking.referenceNumber}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Status</p>
            <Badge variant={getStatusBadgeVariant(booking.status)}>
              {booking.status}
            </Badge>
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Court</p>
          <p className="font-medium">{booking.courtName}</p>
          <p className="text-sm text-muted-foreground">{booking.courtVenue}</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Date</p>
            <p className="font-medium">
              {format(new TZDate(booking.date, TIME_ZONE), 'MMMM d, yyyy')}
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Time</p>
            <p className="font-medium">
              {booking.startTime} - {booking.endTime}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Player Name</p>
            <p className="font-medium">{booking.userName}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Phone</p>
            <p className="font-medium">{booking.userPhone || 'N/A'}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Subtotal</p>
            <p className="font-medium">{formatPeso(booking.subtotal)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Convenience Fee</p>
            <p className="font-medium">{formatPeso(booking.convenienceFee)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="font-bold">{formatPeso(booking.total)}</p>
          </div>
        </div>

        <div>
          <p className="text-sm text-muted-foreground">Booked On</p>
          <p className="font-medium">
            {format(
              new TZDate(booking.createdAt, TIME_ZONE),
              "MMMM d, yyyy 'at' h:mm a"
            )}
          </p>
        </div>
      </div>
    </DialogContent>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleCopy}
            className="text-muted-foreground"
          />
        }
      />
      <TooltipContent>{copied ? 'Copied!' : 'Copy'}</TooltipContent>
    </Tooltip>
  );
}

export function BookingsTable({
  bookings,
}: {
  bookings: AdminBookingDetailDTO[];
}) {
  const [selectedBooking, setSelectedBooking] =
    useState<AdminBookingDetailDTO | null>(null);

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Reference</TableHead>
            <TableHead>Player Name</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Court</TableHead>
            <TableHead>Date/Time</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.map((booking) => {
            return (
              <TableRow key={booking.uuid}>
                <TableCell className="font-medium">
                  {booking.referenceNumber}
                </TableCell>
                <TableCell>{booking.userName}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <span>{booking.userPhone || 'N/A'}</span>
                    {booking.userPhone && (
                      <CopyButton value={booking.userPhone} />
                    )}
                  </div>
                </TableCell>
                <TableCell>{booking.courtName}</TableCell>
                <TableCell>
                  <div>
                    <div>
                      {format(
                        new TZDate(booking.date, TIME_ZONE),
                        'MMM d, yyyy'
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {booking.startTime} - {booking.endTime}
                    </div>
                  </div>
                </TableCell>
                <TableCell>{formatPeso(booking.total)}</TableCell>
                <TableCell>
                  <Badge variant={getStatusBadgeVariant(booking.status)}>
                    {booking.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Dialog>
                    <DialogTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setSelectedBooking(booking)}
                        >
                          <EyeIcon className="size-4" />
                        </Button>
                      }
                    />
                    {selectedBooking?.uuid === booking.uuid && (
                      <BookingDetailsDialog booking={selectedBooking} />
                    )}
                  </Dialog>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {bookings.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No bookings found.
        </div>
      )}
    </>
  );
}

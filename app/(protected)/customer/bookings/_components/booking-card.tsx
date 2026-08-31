import Link from 'next/link';
import { format } from 'date-fns';
import { formatPeso, phtMidnight } from '@/utils/date-format';
import { CalendarIcon, ClockIcon, MapPinIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { CustomerBookingDTO } from '@/data/booking-dto';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { CancelBookingButton } from '@/app/(protected)/customer/_components/cancel-booking-button';
import { formatBookingStatus } from '@/utils/booking-status-format';

interface BookingCardProps {
  booking: CustomerBookingDTO;
  canReview?: boolean;
  onReviewClick?: (
    courtId: number,
    courtName: string,
    bookingId: string
  ) => void;
}

export function BookingCard({
  booking,
  canReview,
  onReviewClick,
}: BookingCardProps) {
  const handleLeaveReviewClick = () => {
    onReviewClick?.(booking.courtId, booking.courtName, booking.uuid);
  };

  const canCancel = booking.status === BookingStatus.CONFIRMED;

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between">
        <div>
          <Link
            href={`/courts/${booking.courtUuid}`}
            className="font-heading font-semibold hover:underline"
          >
            {booking.courtName}
          </Link>
          <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            <span>{booking.venue}</span>
          </div>
        </div>
        <Badge
          variant={
            booking.status === BookingStatus.CONFIRMED
              ? 'default'
              : booking.status === BookingStatus.COMPLETED
                ? 'secondary'
                : 'destructive'
          }
        >
          {formatBookingStatus(booking.status)}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div className="flex items-center gap-2">
          <CalendarIcon className="size-4 text-muted-foreground" />
          <span>{format(phtMidnight(booking.date), 'MMM d, yyyy')}</span>
        </div>
        <div className="flex items-center gap-2">
          <ClockIcon className="size-4 text-muted-foreground" />
          <span>
            {booking.startTime} - {booking.endTime}
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Reference</p>
          <p className="font-mono text-sm">{booking.referenceNumber}</p>
        </div>
        <div className="flex items-center gap-2">
          {canReview && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleLeaveReviewClick}
            >
              Leave review
            </Button>
          )}
          {canCancel && (
            <CancelBookingButton
              referenceNumber={booking.referenceNumber}
              courtName={booking.courtName}
            />
          )}
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="font-semibold">₱{formatPeso(booking.total)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

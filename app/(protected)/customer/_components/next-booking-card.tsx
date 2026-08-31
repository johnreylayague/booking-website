'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { CalendarIcon, ClockIcon, MapPinIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty';
import type { CustomerBookingDTO } from '@/data/booking-dto';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { CancelBookingButton } from './cancel-booking-button';
import { formatBookingStatus } from '@/utils/booking-status-format';

interface NextBookingCardProps {
  booking: CustomerBookingDTO | null;
}

/**
 * "Next booking" card — renders the soonest CONFIRMED booking with View and
 * Cancel CTAs, or an empty-state when nothing is upcoming.
 */
export function NextBookingCard({ booking }: NextBookingCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Next Booking</CardTitle>
      </CardHeader>
      <CardContent>
        {!booking ? (
          <Empty>
            <EmptyTitle>No upcoming bookings</EmptyTitle>
            <EmptyDescription>
              Browse courts to make your first booking.
            </EmptyDescription>
          </Empty>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <Link
                  href={`/courts/${booking.courtUuid}`}
                  className="font-heading font-semibold hover:underline"
                >
                  {booking.courtName}
                </Link>
                <div className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                  <MapPinIcon className="size-3.5" />
                  <span className="truncate">{booking.venue}</span>
                </div>
              </div>
              <Badge>{formatBookingStatus(booking.status)}</Badge>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex items-center gap-2">
                <CalendarIcon className="size-4 text-muted-foreground" />
                <span>
                  {format(
                    new TZDate(booking.date, TIME_ZONE),
                    'EEE, MMM d, yyyy'
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ClockIcon className="size-4 text-muted-foreground" />
                <span>
                  {booking.startTime} - {booking.endTime}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Reference</p>
                <p className="font-mono text-sm">{booking.referenceNumber}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/courts/${booking.courtUuid}`}
                  className="inline-flex h-7 items-center justify-center rounded-[min(var(--radius-md),12px)] border border-border bg-background px-2.5 text-[0.8rem] font-medium transition-all hover:bg-muted hover:text-foreground"
                >
                  View
                </Link>
                {booking.status === BookingStatus.CONFIRMED && (
                  <CancelBookingButton
                    referenceNumber={booking.referenceNumber}
                    courtName={booking.courtName}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

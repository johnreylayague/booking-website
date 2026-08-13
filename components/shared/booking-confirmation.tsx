'use client';

import { DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { format } from 'date-fns';
import { formatPeso } from '@/lib/utils/date-format';

interface BookingConfirmationProps {
  courtName: string;
  courtVenue: string;
  referenceNumber: string;
  selectedDate: Date;
  startTime: string;
  endTime: string;
  paymentMethod: PaymentMethod | null;
  total: number;
  onDone: () => void;
}

export function BookingConfirmation({
  courtName,
  courtVenue,
  referenceNumber,
  selectedDate,
  startTime,
  endTime,
  paymentMethod,
  total,
  onDone,
}: BookingConfirmationProps) {
  const fmt = (date: Date) => format(date, 'MMM d, yyyy');

  return (
    <div className="space-y-6 text-center py-4">
      <DialogHeader>
        <DialogTitle className="text-center text-xl">
          Booking Confirmed!
        </DialogTitle>
      </DialogHeader>

      <div className="space-y-4">
        <div className="flex justify-center">
          <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center">
            <svg
              className="h-8 w-8 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Reference Number</span>
            <span className="font-mono font-semibold">{referenceNumber}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Court</span>
            <span className="font-medium">{courtName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Venue</span>
            <span className="font-medium">{courtVenue}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Date</span>
            <span className="font-medium">{fmt(selectedDate)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Time</span>
            <span className="font-medium">
              {startTime} - {endTime}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Payment Method</span>
            <span className="text-muted-foreground capitalize">
              {paymentMethod?.toLowerCase()}
            </span>
          </div>
          <Separator />
          <div className="flex justify-between font-semibold text-base">
            <span>Total Paid</span>
            <span>₱{formatPeso(total)}</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">
          A confirmation receipt has been sent to your email.
        </p>
        <Button className="w-full" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

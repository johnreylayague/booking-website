'use client';

import { useFormContext, Controller } from 'react-hook-form';
import { DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { format } from 'date-fns';
import { formatPeso } from '@/lib/utils/date-format';
import { BookingFormData } from '@/app/(public)/courts/[id]/_schema/booking-schema';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';

interface CheckoutFormContentProps {
  courtName: string;
  courtVenue: string;
  selectedDate: Date;
  startTime: string;
  endTime: string;
  subtotal: number;
  convenienceFee: number;
  total: number;
  isBooking: boolean;
  onCancel: () => void;
  onBook: () => void;
}

export function CheckoutFormContent({
  courtName,
  courtVenue,
  selectedDate,
  startTime,
  endTime,
  subtotal,
  convenienceFee,
  total,
  isBooking,
  onCancel,
  onBook,
}: CheckoutFormContentProps) {
  const { handleSubmit, control } = useFormContext<BookingFormData>();
  const fmt = (date: Date) => format(date, 'MMM d, yyyy');

  return (
    <div className="space-y-6">
      <DialogHeader>
        <DialogTitle>Complete Your Booking</DialogTitle>
      </DialogHeader>

      <div className="space-y-4 text-sm">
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
        <Separator />
        <div className="flex justify-between">
          <span className="text-muted-foreground">Subtotal</span>
          <span>₱{formatPeso(subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Convenience Fee (5%)</span>
          <span>₱{formatPeso(convenienceFee)}</span>
        </div>
        <Separator />
        <div className="flex justify-between font-semibold text-base">
          <span>Total</span>
          <span>₱{formatPeso(total)}</span>
        </div>
      </div>

      <Separator />

      <Controller
        name="paymentMethod"
        control={control}
        render={({ field, fieldState }) => (
          <Field orientation="vertical" data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Select Payment Method</FieldLabel>
            <RadioGroup
              id={field.name}
              name={field.name}
              value={field.value ?? ''}
              onValueChange={field.onChange}
              className="space-y-2"
            >
              <div className="flex items-center space-x-2 border rounded-md p-3">
                <RadioGroupItem value="GCASH" id="gcash" />
                <Label htmlFor="gcash" className="flex-1 cursor-pointer">
                  GCash
                </Label>
              </div>
              <div className="flex items-center space-x-2 border rounded-md p-3">
                <RadioGroupItem value="MAYA" id="maya" />
                <Label htmlFor="maya" className="flex-1 cursor-pointer">
                  Maya
                </Label>
              </div>
              <div className="flex items-center space-x-2 border rounded-md p-3">
                <RadioGroupItem value="CARD" id="card" />
                <Label htmlFor="card" className="flex-1 cursor-pointer">
                  Card
                </Label>
              </div>
            </RadioGroup>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          className="flex-1"
          disabled={isBooking}
          onClick={handleSubmit(onBook)}
        >
          {isBooking ? 'Processing...' : `Pay ₱${formatPeso(total)}`}
        </Button>
      </div>
    </div>
  );
}

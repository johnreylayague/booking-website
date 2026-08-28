'use client';

import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel, FieldError } from '@/components/ui/field';
import { showErrorToast } from '@/utils/toast-utils';
import { PaymentMethod } from '@/prisma/generated/prisma/enums';
import { PAYMENT_METHOD_LABELS } from '@/constants/booking';
import {
  paymentFormSchema,
  type PaymentFormData,
} from '@/app/(protected)/cashier/pos/_schemas/cashier-booking-schema';

interface PaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  booking?: {
    courtName: string;
    date: string;
    startTime: string;
    endTime: string;
    duration: number;
    ratePerHour: number;
  } | null;
  onSubmit: (payment: PaymentFormData) => void;
  isPending?: boolean;
}

export function PaymentDialog({
  open,
  onOpenChange,
  total,
  booking,
  onSubmit,
  isPending = false,
}: PaymentDialogProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('CASH');

  const {
    handleSubmit,
    control,
    watch,
    reset,
    setValue,
    formState: { errors, isValid },
  } = useForm<PaymentFormData>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: {
      method: 'CASH',
      cashTendered: '',
      paymentReference: '',
    },
    mode: 'onChange',
  });

  const cashTendered = watch('cashTendered');
  const paymentReference = watch('paymentReference');

  const cashTenderedNum = Number(cashTendered) || 0;
  const change = cashTenderedNum - total;

  const insufficientCash = selectedMethod === 'CASH' && cashTenderedNum < total;
  const submitDisabled = !isValid || insufficientCash;

  const onFormSubmit = handleSubmit((data: PaymentFormData) => {
    onSubmit(data);
    reset();
    setSelectedMethod('CASH');
  });

  const handleOpenChange = (o: boolean) => {
    if (!o) {
      reset();
      setSelectedMethod('CASH');
    }
    onOpenChange(o);
  };

  const handleMethodChange = (method: PaymentMethod) => {
    setSelectedMethod(method);
    // Keep RHF's `method` field in sync so the schema's refine rules
    // (cashTendered required for CASH, paymentReference required for non-CASH)
    // re-evaluate against the newly-picked method. Without this, the form
    // stays invalid for the previously-required field after switching methods.
    setValue('method', method, { shouldValidate: true, shouldDirty: true });
  };

  const handleCancel = () => handleOpenChange(false);

  const methods: PaymentMethod[] = ['CASH', 'GCASH', 'MAYA', 'CARD'];

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Take Payment</DialogTitle>
        </DialogHeader>
        <form onSubmit={onFormSubmit} className="space-y-4">
          {booking && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm rounded-md border border-input/50 bg-muted/30 px-3 py-2">
              <dt className="text-muted-foreground">Court</dt>
              <dd className="font-medium">{booking.courtName}</dd>

              <dt className="text-muted-foreground">Date</dt>
              <dd className="font-medium tabular-nums">{booking.date}</dd>

              <dt className="text-muted-foreground">Time</dt>
              <dd className="font-medium tabular-nums">
                {booking.startTime}–{booking.endTime}
              </dd>

              <dt className="text-muted-foreground">Duration</dt>
              <dd className="font-medium tabular-nums">
                {booking.duration} {booking.duration === 1 ? 'hour' : 'hours'}
              </dd>

              <dt className="text-muted-foreground">Rate/hr</dt>
              <dd className="font-medium tabular-nums">
                ₱{booking.ratePerHour.toFixed(2)}
              </dd>

              <dt className="text-muted-foreground">Total</dt>
              <dd className="font-medium tabular-nums">₱{total.toFixed(2)}</dd>
            </dl>
          )}
          {/* Payment Method Buttons */}
          <div className="flex gap-2">
            {methods.map((method) => {
              const handleMethodClick = () => handleMethodChange(method);
              return (
                <Button
                  key={method}
                  type="button"
                  variant={selectedMethod === method ? 'default' : 'outline'}
                  aria-pressed={selectedMethod === method}
                  onClick={handleMethodClick}
                  data-testid={`cashier-payment-method-${method}`}
                  className="flex-1"
                >
                  {PAYMENT_METHOD_LABELS[method]}
                </Button>
              );
            })}
          </div>

          {/* CASH: Cash Tendered + Change Display */}
          {selectedMethod === 'CASH' && (
            <>
              <Controller
                name="cashTendered"
                control={control}
                render={({ field, fieldState }) => (
                  <Field
                    orientation="vertical"
                    data-invalid={fieldState.invalid}
                  >
                    <FieldLabel htmlFor={field.name}>
                      Cash Tendered (&#8369;)
                    </FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      type="number"
                      inputMode="decimal"
                      placeholder="0.00"
                      aria-invalid={fieldState.invalid}
                      data-testid="cashier-cash-tendered-input"
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                    {errors.cashTendered && !fieldState.invalid && (
                      <FieldError
                        errors={[{ message: errors.cashTendered.message }]}
                      />
                    )}
                  </Field>
                )}
              />

              <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                <span className="text-sm text-muted-foreground">
                  Change (&#8369;)
                </span>
                <span
                  className="text-lg font-semibold"
                  data-testid="cashier-cash-change-display"
                >
                  &#8369;{change >= 0 ? change.toFixed(2) : '0.00'}
                </span>
              </div>

              {insufficientCash && (
                <p
                  data-testid="cashier-cash-tendered-insufficient"
                  className="text-xs text-destructive"
                >
                  Cash tendered must be at least ₱{total.toFixed(2)}.
                </p>
              )}
            </>
          )}

          {/* non-CASH: Reference Number */}
          {selectedMethod !== 'CASH' && (
            <Controller
              name="paymentReference"
              control={control}
              render={({ field, fieldState }) => (
                <Field orientation="vertical" data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Reference Number</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    placeholder="Enter reference number"
                    aria-invalid={fieldState.invalid}
                    data-testid="cashier-payment-reference-input"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                  {errors.paymentReference && !fieldState.invalid && (
                    <FieldError
                      errors={[{ message: errors.paymentReference.message }]}
                    />
                  )}
                </Field>
              )}
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitDisabled || isPending}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Confirming...
                </>
              ) : (
                'Confirm Payment'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

'use client';

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { CustomerFilledState } from './customer-filled-state';
import { CustomerSearchPanel } from './customer-search-panel';
import { PaymentEmptyState } from './payment-empty-state';
import { PaymentFilledState } from './payment-filled-state';
import { pad2 } from '@/utils/number-format';

// ─── Types ───────────────────────────────────────────────────────────────────

type Customer =
  | { type: 'registered'; fullName: string; phoneNumber?: string | null }
  | { type: 'walkin'; fullName: string; phoneNumber?: string | null };

type Payment =
  | { method: 'CASH'; cashTendered: number; cashChange: number }
  | { method: 'GCASH' | 'MAYA' | 'CARD'; paymentReference: string };

type Selection = {
  courtName: string;
  hours: number[];
  ratePerHour: number;
};

type Props = {
  customer: Customer | null;
  payment: Payment | null;
  selection: Selection;
  date: string;
  canConfirm: boolean;
  isPending?: boolean;
  onSelectCustomer: (customer: {
    id: number;
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    groupSlug: 'customers' | 'walkins';
  }) => void;
  onAddWalkIn: () => void;
  onClearCustomer: () => void;
  onOpenPayment: () => void;
  onConfirm: () => void;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}

function BookingDetails({
  selection,
  date,
}: {
  selection: Selection;
  date: string;
}) {
  const { courtName, hours, ratePerHour } = selection;
  const sorted = [...hours].sort((a, b) => a - b);
  const start = sorted[0];
  const end = sorted[sorted.length - 1] + 1; // exclusive
  const duration = hours.length;
  const total = Number(ratePerHour) * duration;
  // Guard against the empty-hours case: without this, `start` is `undefined`
  // and `end` is `NaN`, rendering `undefined:00–NaN:00` in the time range.
  const hasHours =
    hours.length > 0 && Number.isFinite(start) && Number.isFinite(end);
  const timeRange =
    hasHours && start != null && end != null
      ? `${pad2(start)}:00–${pad2(end)}:00`
      : '—';
  const durationLabel = hasHours
    ? `${duration} ${duration === 1 ? 'hour' : 'hours'}`
    : '—';
  const rateLabel = `₱${Number(ratePerHour).toFixed(2)}`;
  const totalLabel = `₱${total.toFixed(2)}`;
  const dateLabel = hasHours
    ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : '—';

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      <dt className="text-muted-foreground">Court</dt>
      <dd className="font-medium">{courtName || '—'}</dd>

      <dt className="text-muted-foreground">Date</dt>
      <dd className="font-medium tabular-nums">{dateLabel}</dd>

      <dt className="text-muted-foreground">Time</dt>
      <dd className="font-medium tabular-nums">{timeRange}</dd>

      <dt className="text-muted-foreground">Duration</dt>
      <dd className="font-medium tabular-nums">{durationLabel}</dd>

      <dt className="text-muted-foreground">Rate/hr</dt>
      <dd className="font-medium tabular-nums">{rateLabel}</dd>

      <dt className="text-muted-foreground">Total</dt>
      <dd className="font-medium tabular-nums">{totalLabel}</dd>
    </dl>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export function CheckoutCard({
  customer,
  payment,
  selection,
  date,
  canConfirm,
  isPending,
  onSelectCustomer,
  onAddWalkIn,
  onClearCustomer,
  onOpenPayment,
  onConfirm,
}: Props) {
  const total = Number(selection.ratePerHour) * selection.hours.length;

  return (
    <Card data-testid="cashier-checkout-card">
      <CardHeader>
        <CardTitle>Booking Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Section title="Customer">
          {customer ? (
            <CustomerFilledState
              fullName={customer.fullName}
              phoneNumber={customer.phoneNumber}
              onClearCustomer={onClearCustomer}
            />
          ) : (
            <CustomerSearchPanel
              onSelect={onSelectCustomer}
              onAddWalkIn={onAddWalkIn}
            />
          )}
        </Section>

        <Separator />

        <Section title="Booking Details">
          <BookingDetails selection={selection} date={date} />
        </Section>

        <Separator />

        <Section title="Total">
          <span className="text-2xl font-semibold">₱{total}</span>
        </Section>

        <Separator />

        <Section title="Payment">
          {payment ? (
            <PaymentFilledState
              method={payment.method}
              cashTendered={
                'cashTendered' in payment ? payment.cashTendered : null
              }
              cashChange={'cashChange' in payment ? payment.cashChange : null}
              paymentReference={
                'paymentReference' in payment ? payment.paymentReference : null
              }
              onOpenPayment={onOpenPayment}
            />
          ) : (
            <PaymentEmptyState
              onOpenPayment={onOpenPayment}
              disabled={!selection.hours.length}
            />
          )}
        </Section>
      </CardContent>

      <CardFooter>
        <Button
          className="w-full"
          disabled={isPending || !canConfirm}
          onClick={onConfirm}
          data-testid="cashier-confirm-booking-btn"
        >
          Confirm Booking
        </Button>
      </CardFooter>
    </Card>
  );
}

'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CourtGrid } from './court-grid';
import { TimeSlotPicker } from './time-slot-picker';
import { InlineSelectionSummary } from './inline-selection-summary';
import { CheckoutCard } from './checkout-card';
import { WalkInDialog } from './walk-in-dialog';
import { PaymentDialog } from './payment-dialog';
import { ReceiptDialog, type ReceiptData } from './receipt-dialog';
import { createCashierBooking } from '@/actions/cashier-booking-actions';
import { showSuccessToast, showErrorToast } from '@/utils/toast-utils';
import {
  getHourPhtFromTime,
  getCurrentPhtHour,
} from '@/utils/operating-hours-pht';
import { ActionResult } from '@/utils/action-result';
import type { PaymentFormData } from '@/app/(protected)/cashier/pos/_schemas/cashier-booking-schema';
import { pad2 } from '@/utils/number-format';
import type { CashierTodaySnapshot } from '@/data/cashier-booking-dto';

type Props = {
  snapshot: CashierTodaySnapshot;
};

// Discriminated union matching spec §5.4
type Customer =
  | {
      kind: 'user';
      data: {
        id: number;
        uuid: string;
        fullName: string;
        phoneNumber: string | null;
      };
    }
  | {
      kind: 'walkIn';
      data: {
        id: number;
        uuid: string;
        fullName: string;
        phoneNumber: string | null;
      };
    };

export function CashierDashboardClient({ snapshot }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(
    null
  );
  const [selectedHours, setSelectedHours] = useState<number[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [payment, setPayment] = useState<PaymentFormData | null>(null);
  const [dialogOpen, setDialogOpen] = useState<'walkIn' | 'payment' | null>(
    null
  );
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);

  const handleReceiptClose = () => {
    setReceiptData(null);
    setSelectedCourtUuid(null);
    setSelectedHours([]);
    setCustomer(null);
    setPayment(null);
    router.refresh();
  };

  const nowPhtHour = getCurrentPhtHour();

  const selectedCourt =
    snapshot.courts.find((c) => c.uuid === selectedCourtUuid) ?? null;

  const courtBookings = snapshot.existingBookings.filter(
    (b) => b.courtId === selectedCourt?.id
  );

  const courtBlocked = snapshot.blockedSlots.filter(
    (b) => b.courtId === selectedCourt?.id
  );

  const bookedHours = (() => {
    const set = new Set<number>();
    courtBookings.forEach((b) => {
      for (
        let h = getHourPhtFromTime(b.startTime);
        h < getHourPhtFromTime(b.endTime);
        h++
      ) {
        set.add(h);
      }
    });
    return set;
  })();

  const blockedHours = (() => {
    const set = new Set<number>();
    courtBlocked.forEach((b) => set.add(getHourPhtFromTime(b.time)));
    return set;
  })();

  const pastHours = (() => {
    const set = new Set<number>();
    for (let h = 0; h < nowPhtHour; h++) set.add(h);
    return set;
  })();

  const allClosedNow = (() => {
    if (snapshot.courts.length === 0) return false;
    return snapshot.courts.every((c) => {
      const oh = c.operatingHours[0];
      if (!oh || oh.closed || oh.availableHours.length === 0) return true;
      const available = new Set(oh.availableHours);
      return !available.has(nowPhtHour);
    });
  })();

  const operatingHours = selectedCourt?.operatingHours[0];

  const canConfirm = Boolean(
    selectedCourt && selectedHours.length && customer && payment
  );

  const customerForCheckout = customer
    ? customer.kind === 'user'
      ? {
          type: 'registered' as const,
          fullName: customer.data.fullName,
          phoneNumber: customer.data.phoneNumber,
        }
      : {
          type: 'walkin' as const,
          fullName: customer.data.fullName,
          phoneNumber: customer.data.phoneNumber,
        }
    : null;

  const paymentForCheckout = payment
    ? payment.method === 'CASH'
      ? {
          method: 'CASH' as const,
          cashTendered: Number(payment.cashTendered),
          cashChange:
            Number(payment.cashTendered) -
            Number(selectedCourt?.pricePerHour ?? 0) * selectedHours.length,
        }
      : {
          method: payment.method,
          paymentReference: payment.paymentReference ?? '',
        }
    : null;

  const bookingForPayment =
    selectedCourt && selectedHours.length > 0
      ? (() => {
          const sorted = [...selectedHours].sort((a, b) => a - b);
          const earliest = sorted[0];
          const latest = sorted[sorted.length - 1];
          return {
            courtName: selectedCourt.name,
            date: snapshot.date,
            startTime: `${pad2(earliest)}:00`,
            endTime: `${pad2(latest + 1)}:00`,
            duration: selectedHours.length,
            ratePerHour: Number(selectedCourt.pricePerHour),
          };
        })()
      : null;

  // ── Modal handlers ──────────────────────────────────────────────────────────

  const handleOpenPayment = () => setDialogOpen('payment');

  const handleSelectCourt = (uuid: string) => {
    setSelectedCourtUuid(uuid);
    setSelectedHours([]);
  };

  const handleAddWalkIn = () => setDialogOpen('walkIn');
  const handleWalkInOpenChange = (open: boolean) =>
    setDialogOpen(open ? 'walkIn' : null);
  const handlePaymentOpenChange = (open: boolean) =>
    setDialogOpen(open ? 'payment' : null);

  const handleSelectCustomer = (result: {
    id: number;
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
    groupSlug: 'customers' | 'walkins';
  }) => {
    setCustomer({
      kind: result.groupSlug === 'walkins' ? 'walkIn' : 'user',
      data: {
        id: result.id,
        uuid: result.uuid,
        fullName: result.fullName,
        phoneNumber: result.phoneNumber,
      },
    });
  };

  const handleClearCustomer = () => setCustomer(null);

  const handleWalkInCreated = (data: {
    id: number;
    uuid: string;
    fullName: string;
    phoneNumber: string | null;
  }) => {
    setCustomer({ kind: 'walkIn', data });
    setDialogOpen(null);
  };

  const handlePaymentSubmit = (data: PaymentFormData) => {
    setPayment(data);
    setDialogOpen(null);
  };

  // ── Confirm handler (spec §5.8) ─────────────────────────────────────────────

  const handleConfirm = () => {
    if (!selectedCourt || selectedHours.length === 0) {
      showErrorToast('Please select a court and at least one time slot.');
      return;
    }
    if (!customer) {
      showErrorToast('Please select or add a customer.');
      return;
    }
    if (!payment) {
      showErrorToast('Please complete the payment details.');
      return;
    }

    const court = selectedCourt;
    const profile = customer;
    const pay = payment;
    startTransition(async () => {
      try {
        const idempotencyKey = crypto.randomUUID();
        const sortedHours = [...selectedHours].sort((a, b) => a - b);
        const earliest = sortedHours[0];
        const latest = sortedHours[sortedHours.length - 1];

        const result = await createCashierBooking({
          courtUuid: court.uuid,
          date: snapshot.date,
          startTime: `${String(earliest).padStart(2, '0')}:00`,
          endTime: `${String(latest + 1).padStart(2, '0')}:00`,
          duration: selectedHours.length,
          idempotencyKey,
          profileId: profile.data.id,
          paymentMethod: pay.method,
          cashTendered:
            pay.method === 'CASH' ? Number(pay.cashTendered) : undefined,
          paymentReference:
            pay.method !== 'CASH' ? pay.paymentReference : undefined,
        });

        if (result.type === ActionResult.SUCCESS) {
          showSuccessToast(`Booking ${result.data.referenceNumber} confirmed`);
          const totalAmount =
            Number(court.pricePerHour) * selectedHours.length;
          const cashTenderedNum =
            pay.method === 'CASH' ? Number(pay.cashTendered) : undefined;
          const cashChangeNum =
            cashTenderedNum !== undefined
              ? cashTenderedNum - totalAmount
              : undefined;

          setReceiptData({
            referenceNumber: result.data.referenceNumber,
            venueName: court.venue?.name,
            courtName: court.name,
            date: snapshot.date,
            startTime: `${pad2(earliest)}:00`,
            endTime: `${pad2(latest + 1)}:00`,
            duration: selectedHours.length,
            ratePerHour: Number(court.pricePerHour),
            total: result.data.total ?? totalAmount,
            customerName: profile.data.fullName,
            customerPhone: profile.data.phoneNumber,
            paymentMethod: pay.method,
            cashTendered: cashTenderedNum,
            cashChange: cashChangeNum,
            paymentReference: pay.paymentReference,
            timestamp: new Date().toLocaleString(),
          });
        }
        if (
          result.type === ActionResult.VALIDATION ||
          result.type === ActionResult.UNEXPECTED
        ) {
          showErrorToast(result.message);
        }
        if (result.type === ActionResult.CONFLICT) {
          showErrorToast(result.message);
          const conflicting = new Set(
            (result.errors.conflictingHours ?? []).map((h: string) =>
              Number(h.split(':')[0])
            )
          );
          setSelectedHours((prev) => prev.filter((h) => !conflicting.has(h)));
          router.refresh();
        }
        if (result.type === ActionResult.OUT_OF_HOURS) {
          showErrorToast(result.message);
          setSelectedHours([]);
          router.refresh();
        }
      } catch (error) {
        console.error('Confirm failed:', error);
        showErrorToast('An error occurred. Please try again.');
      }
    });
  };

  return (
    <div className="container py-6 space-y-6">
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <h2 className="font-heading text-xl font-semibold">
            Today · {snapshot.date}
          </h2>
          {allClosedNow && (
            <div
              data-testid="cashier-all-closed-banner"
              className="rounded-md border border-dashed border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground"
            >
              All courts are currently outside operating hours. New bookings
              will be rejected until the venue opens.
            </div>
          )}
          <CourtGrid
            courts={snapshot.courts}
            blockedSlots={snapshot.blockedSlots}
            existingBookings={snapshot.existingBookings}
            selectedCourtUuid={selectedCourtUuid}
            onSelectCourt={handleSelectCourt}
          />
          {selectedCourt && operatingHours && (
            <TimeSlotPicker
              courtName={selectedCourt.name}
              courtUuid={selectedCourt.uuid}
              availableHours={operatingHours.availableHours}
              bookedHours={bookedHours}
              blockedHours={blockedHours}
              pastHours={pastHours}
              selectedHours={selectedHours}
              onChange={setSelectedHours}
            />
          )}
          {selectedHours.length > 0 && selectedCourt && (
            <InlineSelectionSummary
              courtName={selectedCourt.name}
              hours={selectedHours}
              ratePerHour={Number(selectedCourt.pricePerHour)}
            />
          )}
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <CheckoutCard
            customer={customerForCheckout}
            payment={paymentForCheckout}
            selection={{
              courtName: selectedCourt?.name ?? '',
              hours: selectedHours,
              ratePerHour: Number(selectedCourt?.pricePerHour ?? 0),
            }}
            date={snapshot.date}
            canConfirm={canConfirm}
            isPending={isPending}
            onSelectCustomer={handleSelectCustomer}
            onAddWalkIn={handleAddWalkIn}
            onClearCustomer={handleClearCustomer}
            onOpenPayment={handleOpenPayment}
            onConfirm={handleConfirm}
          />
        </aside>
      </div>

      <WalkInDialog
        open={dialogOpen === 'walkIn'}
        onOpenChange={handleWalkInOpenChange}
        onCreated={handleWalkInCreated}
      />

      <PaymentDialog
        open={dialogOpen === 'payment'}
        onOpenChange={handlePaymentOpenChange}
        total={Number(selectedCourt?.pricePerHour ?? 0) * selectedHours.length}
        booking={bookingForPayment}
        onSubmit={handlePaymentSubmit}
        isPending={isPending}
      />

      <ReceiptDialog
        open={Boolean(receiptData)}
        receiptData={receiptData}
        onClose={handleReceiptClose}
      />
    </div>
  );
}

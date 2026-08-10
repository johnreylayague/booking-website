'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CourtGrid } from './court-grid';
import { TimeSlotPicker } from './time-slot-picker';
import { InlineSelectionSummary } from './inline-selection-summary';
import { CheckoutCard } from './checkout-card';
import { CustomerSearchDialog } from './modals/customer-search-dialog';
import { WalkInDialog } from './modals/walk-in-dialog';
import { PaymentDialog } from './modals/payment-dialog';
import { createCashierBooking } from '@/actions/cashier-booking-actions';
import { showSuccessToast, showErrorToast } from '@/lib/utils/toast-utils';
import type { PaymentFormData } from '@/lib/schemas/cashier-booking-schema';

type Props = {
  snapshot: Awaited<ReturnType<typeof import('@/data/cashier-booking-dto').getCashierTodaySnapshot>>;
};

// Discriminated union matching spec §5.4
type Customer =
  | { kind: 'user'; data: { uuid: string; fullName: string; phoneNumber: string | null } }
  | { kind: 'walkIn'; data: { uuid: string; fullName: string; phoneNumber: string | null } };

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function CashierDashboardClient({ snapshot }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
  const [selectedHours, setSelectedHours] = useState<number[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [payment, setPayment] = useState<PaymentFormData | null>(null);
  const [dialogOpen, setDialogOpen] = useState<'customer' | 'walkIn' | 'payment' | null>(null);

  const selectedCourt = useMemo(
    () => snapshot.courts.find((c) => c.uuid === selectedCourtUuid) ?? null,
    [snapshot.courts, selectedCourtUuid]
  );

  const courtBookings = useMemo(
    () => snapshot.existingBookings.filter((b) => b.courtId === selectedCourt?.id),
    [snapshot.existingBookings, selectedCourt]
  );

  const courtBlocked = useMemo(
    () => snapshot.blockedSlots.filter((b) => b.courtId === selectedCourt?.id),
    [snapshot.blockedSlots, selectedCourt]
  );

  const bookedHours = useMemo(() => {
    const set = new Set<number>();
    courtBookings.forEach((b) => {
      for (let h = b.startTime.getUTCHours(); h < b.endTime.getUTCHours(); h++) {
        set.add(h);
      }
    });
    return set;
  }, [courtBookings]);

  const blockedHours = useMemo(() => {
    const set = new Set<number>();
    courtBlocked.forEach((b) => set.add(b.time.getUTCHours()));
    return set;
  }, [courtBlocked]);

  const operatingHours = selectedCourt?.operatingHours[0];

  const canConfirm = Boolean(selectedCourt && selectedHours.length && customer && payment);

  const bookingForPayment =
    selectedCourt && selectedHours.length > 0
      ? (() => {
          const sorted = [...selectedHours].sort((a, b) => a - b);
          const earliest = sorted[0];
          const latest = sorted[sorted.length - 1];
          return {
            courtName: selectedCourt.name,
            date: snapshot.date,
            startTime: `${pad(earliest)}:00`,
            endTime: `${pad(latest + 1)}:00`,
            duration: selectedHours.length,
            ratePerHour: Number(selectedCourt.pricePerHour),
          };
        })()
      : null;

  // ── Modal handlers ──────────────────────────────────────────────────────────

  const handleOpenCustomer = () => setDialogOpen('customer');
  const handleOpenPayment = () => setDialogOpen('payment');

  const handleCustomerSelect = (result: { kind: 'user'; data: { uuid: string; fullName: string; phoneNumber: string | null } }) => {
    setCustomer(result);
    setDialogOpen(null);
  };

  const handleWalkInCreated = (data: { uuid: string; fullName: string; phoneNumber: string | null }) => {
    setCustomer({ kind: 'walkIn', data });
    setDialogOpen(null);
  };

  const handlePaymentSubmit = (data: PaymentFormData) => {
    setPayment(data);
    setDialogOpen(null);
  };

  // ── Confirm handler (spec §5.8) ─────────────────────────────────────────────

  const handleConfirm = () => {
    if (!canConfirm) return;
    startTransition(async () => {
      try {
        const idempotencyKey = crypto.randomUUID();
        const earliest = selectedHours.sort((a, b) => a - b)[0];
        const latest = selectedHours.sort((a, b) => a - b)[selectedHours.length - 1];

        const result = await createCashierBooking({
          courtUuid: selectedCourt!.uuid,
          date: snapshot.date,
          startTime: `${String(earliest).padStart(2, '0')}:00`,
          endTime: `${String(latest + 1).padStart(2, '0')}:00`,
          duration: selectedHours.length,
          idempotencyKey,
          profileId: customer!.data.uuid,
          paymentMethod: payment!.method,
          cashTendered: payment?.method === 'CASH' ? Number(payment?.cashTendered) : undefined,
          paymentReference: payment?.method !== 'CASH' ? payment?.paymentReference : undefined,
        });

        if (result.type === 'SUCCESS') {
          showSuccessToast(`Booking ${result.booking.referenceNumber} confirmed`);
          setSelectedCourtUuid(null);
          setSelectedHours([]);
          setCustomer(null);
          setPayment(null);
          router.refresh();
        } else if (result.type === 'VALIDATION' || result.type === 'UNEXPECTED') {
          showErrorToast(result.message);
        } else if (result.type === 'CONFLICT') {
          showErrorToast(result.message);
          const conflicting = new Set(
            (result.conflictingHours ?? []).map((h) => Number(h.split(':')[0]))
          );
          setSelectedHours((prev) => prev.filter((h) => !conflicting.has(h)));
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
          <h2 className="font-heading text-xl font-semibold">Today · {snapshot.date}</h2>
          <CourtGrid
            courts={snapshot.courts}
            blockedSlots={snapshot.blockedSlots}
            existingBookings={snapshot.existingBookings}
            selectedCourtUuid={selectedCourtUuid}
            onSelectCourt={(uuid) => {
              setSelectedCourtUuid(uuid);
              setSelectedHours([]);
            }}
          />
          {selectedCourt && operatingHours && (
            <TimeSlotPicker
              courtName={selectedCourt.name}
              courtUuid={selectedCourt.uuid}
              openHour={operatingHours.openTime.getUTCHours()}
              closeHour={operatingHours.closeTime.getUTCHours()}
              bookedHours={bookedHours}
              blockedHours={blockedHours}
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
            customer={
              customer
                ? customer.kind === 'user'
                  ? { type: 'registered' as const, fullName: customer.data.fullName, phoneNumber: customer.data.phoneNumber }
                  : { type: 'walkin' as const, fullName: customer.data.fullName, phoneNumber: customer.data.phoneNumber }
                : null
            }
            payment={
              payment
                ? payment.method === 'CASH'
                  ? { method: 'CASH', cashTendered: Number(payment.cashTendered), cashChange: Number(payment.cashTendered) - (Number(selectedCourt?.pricePerHour ?? 0) * selectedHours.length) }
                  : { method: payment.method, paymentReference: payment.paymentReference ?? '' }
                : null
            }
            selection={{
              courtName: selectedCourt?.name ?? '',
              hours: selectedHours,
              ratePerHour: Number(selectedCourt?.pricePerHour ?? 0),
            }}
            date={snapshot.date}
            canConfirm={canConfirm}
            isPending={isPending}
            onOpenCustomer={handleOpenCustomer}
            onOpenPayment={handleOpenPayment}
            onConfirm={handleConfirm}
          />
        </aside>
      </div>

      <CustomerSearchDialog
        open={dialogOpen === 'customer'}
        onOpenChange={(open) => setDialogOpen(open ? 'customer' : null)}
        onSelect={handleCustomerSelect}
        onAddWalkIn={() => setDialogOpen('walkIn')}
      />

      <WalkInDialog
        open={dialogOpen === 'walkIn'}
        onOpenChange={(open) => setDialogOpen(open ? 'walkIn' : null)}
        onCreated={handleWalkInCreated}
        onCancel={() => setDialogOpen('customer')}
      />

      <PaymentDialog
        open={dialogOpen === 'payment'}
        onOpenChange={(open) => setDialogOpen(open ? 'payment' : null)}
        total={Number(selectedCourt?.pricePerHour ?? 0) * selectedHours.length}
        booking={bookingForPayment}
        onSubmit={handlePaymentSubmit}
      />
    </div>
  );
}

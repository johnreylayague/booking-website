'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CourtGrid } from './court-grid';
import { TimeSlotPicker } from './time-slot-picker';
import { InlineSelectionSummary } from './inline-selection-summary';
import { CheckoutCard } from './checkout-card';
import { WalkInDialog } from './modals/walk-in-dialog';
import { PaymentDialog } from './modals/payment-dialog';
import { createCashierBooking } from '@/actions/cashier-booking-actions';
import { showSuccessToast, showErrorToast } from '@/lib/utils/toast-utils';
import { getHourPht } from '@/lib/operating-hours';
import { ActionResult } from '@/lib/utils/action-result';
import type { PaymentFormData } from '@/lib/schemas/cashier-booking-schema';
import type { CashierTodaySnapshot } from '@/data/cashier-booking-dto';

type Props = {
  snapshot: CashierTodaySnapshot;
};

// Discriminated union matching spec §5.4
type Customer =
  | {
      kind: 'user';
      data: { id: number; uuid: string; fullName: string; phoneNumber: string | null };
    }
  | {
      kind: 'walkIn';
      data: { id: number; uuid: string; fullName: string; phoneNumber: string | null };
    };

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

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

  const selectedCourt = useMemo(
    () => snapshot.courts.find((c) => c.uuid === selectedCourtUuid) ?? null,
    [snapshot.courts, selectedCourtUuid]
  );

  const courtBookings = useMemo(
    () =>
      snapshot.existingBookings.filter((b) => b.courtId === selectedCourt?.id),
    [snapshot.existingBookings, selectedCourt]
  );

  const courtBlocked = useMemo(
    () => snapshot.blockedSlots.filter((b) => b.courtId === selectedCourt?.id),
    [snapshot.blockedSlots, selectedCourt]
  );

  const bookedHours = useMemo(() => {
    const set = new Set<number>();
    courtBookings.forEach((b) => {
      for (
        let h = getHourPht(b.startTime);
        h < getHourPht(b.endTime);
        h++
      ) {
        set.add(h);
      }
    });
    return set;
  }, [courtBookings]);

  const blockedHours = useMemo(() => {
    const set = new Set<number>();
    courtBlocked.forEach((b) => set.add(getHourPht(b.time)));
    return set;
  }, [courtBlocked]);

  const nowPhtHour = getHourPht();
  const pastHours = useMemo(() => {
    const set = new Set<number>();
    for (let h = 0; h < nowPhtHour; h++) set.add(h);
    return set;
  }, [nowPhtHour]);

  const allClosedNow = useMemo(() => {
    if (snapshot.courts.length === 0) return false;
    return snapshot.courts.every((c) => {
      const oh = c.operatingHours[0];
      if (!oh || oh.closed) return true;
      const open = getHourPht(oh.openTime);
      const close = getHourPht(oh.closeTime);
      return nowPhtHour < open || nowPhtHour >= close;
    });
  }, [snapshot.courts, nowPhtHour]);

  const operatingHours = selectedCourt?.operatingHours[0];

  const canConfirm = Boolean(
    selectedCourt && selectedHours.length && customer && payment
  );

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
    if (!canConfirm) return;
    const court = selectedCourt!;
    const profile = customer!;
    const pay = payment!;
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
          showSuccessToast(
            `Booking ${result.booking.referenceNumber} confirmed`
          );
          setSelectedCourtUuid(null);
          setSelectedHours([]);
          setCustomer(null);
          setPayment(null);
          router.refresh();
        } else if (
          result.type === ActionResult.VALIDATION ||
          result.type === ActionResult.UNEXPECTED
        ) {
          showErrorToast(result.message);
        } else if (result.type === ActionResult.CONFLICT) {
          showErrorToast(result.message);
          const conflicting = new Set(
            (result.conflictingHours ?? []).map((h) => Number(h.split(':')[0]))
          );
          setSelectedHours((prev) => prev.filter((h) => !conflicting.has(h)));
          router.refresh();
        } else if (result.type === ActionResult.OUT_OF_HOURS) {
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
              All courts are currently outside operating hours. New bookings will
              be rejected until the venue opens.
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
              openHour={getHourPht(operatingHours.openTime)}
              closeHour={getHourPht(operatingHours.closeTime)}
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
            customer={
              customer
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
                : null
            }
            payment={
              payment
                ? payment.method === 'CASH'
                  ? {
                      method: 'CASH',
                      cashTendered: Number(payment.cashTendered),
                      cashChange:
                        Number(payment.cashTendered) -
                        Number(selectedCourt?.pricePerHour ?? 0) *
                          selectedHours.length,
                    }
                  : {
                      method: payment.method,
                      paymentReference: payment.paymentReference ?? '',
                    }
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
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { CourtGrid } from './court-grid';
import { TimeSlotPicker } from './time-slot-picker';
import { InlineSelectionSummary } from './inline-selection-summary';
import { CheckoutCard } from './checkout-card';

type Props = {
  snapshot: Awaited<ReturnType<typeof import('@/data/cashier-booking-dto').getCashierTodaySnapshot>>;
};

export function CashierDashboardClient({ snapshot }: Props) {
  const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
  const [selectedHours, setSelectedHours] = useState<number[]>([]);
  const [customer, setCustomer] = useState<{ type: 'registered' | 'walkin'; fullName: string; phoneNumber?: string | null } | null>(null);
  const [payment, setPayment] = useState<{ method: 'CASH'; cashTendered: number; cashChange: number } | { method: 'GCASH' | 'MAYA' | 'CARD'; paymentReference: string } | null>(null);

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

  const handleOpenCustomer = () => {
    // TODO: wire to customer-search-dialog (Task 9)
  };
  const handleOpenPayment = () => {
    // TODO: wire to payment-dialog (Task 9)
  };
  const handleConfirm = () => {
    // TODO: wire to createCashierBooking action (Task 9)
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
            customer={customer}
            payment={payment}
            selection={{
              courtName: selectedCourt?.name ?? '',
              hours: selectedHours,
              ratePerHour: Number(selectedCourt?.pricePerHour ?? 0),
            }}
            date={snapshot.date}
            canConfirm={canConfirm}
            onOpenCustomer={handleOpenCustomer}
            onOpenPayment={handleOpenPayment}
            onConfirm={handleConfirm}
          />
        </aside>
      </div>
    </div>
  );
}

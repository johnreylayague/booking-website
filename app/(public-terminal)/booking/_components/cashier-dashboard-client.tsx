'use client';

import { useMemo, useState } from 'react';
import { CourtGrid } from './court-grid';
import { TimeSlotPicker } from './time-slot-picker';
import { InlineSelectionSummary } from './inline-selection-summary';

type Props = {
  snapshot: Awaited<ReturnType<typeof import('@/data/cashier-booking-dto').getCashierTodaySnapshot>>;
};

export function CashierDashboardClient({ snapshot }: Props) {
  const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
  const [selectedHours, setSelectedHours] = useState<number[]>([]);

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

  return (
    <div className="container py-6 space-y-6">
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
  );
}

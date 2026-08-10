'use client';

import { useState } from 'react';
import { CourtGrid } from './court-grid';

type Props = {
  snapshot: Awaited<ReturnType<typeof import('@/data/cashier-booking-dto').getCashierTodaySnapshot>>;
};

export function CashierDashboardClient({ snapshot }: Props) {
  const [selectedCourtUuid, setSelectedCourtUuid] = useState<string | null>(null);
  return (
    <div className="container py-6 space-y-6">
      <h2 className="font-heading text-xl font-semibold">Today · {snapshot.date}</h2>
      <CourtGrid
        courts={snapshot.courts}
        blockedSlots={snapshot.blockedSlots}
        existingBookings={snapshot.existingBookings}
        selectedCourtUuid={selectedCourtUuid}
        onSelectCourt={(uuid) => setSelectedCourtUuid(uuid)}
      />
    </div>
  );
}

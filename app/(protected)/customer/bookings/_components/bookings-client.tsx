'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CustomerBookingDTO } from '@/data/dto-types';
import { BookingCard } from './booking-card';
import { ReviewDialog } from '@/components/shared/review-dialog';

interface BookingsClientProps {
  allBookings: CustomerBookingDTO[];
  reviewedSet: Set<number>;
}

function pastEndTime(b: CustomerBookingDTO): boolean {
  return new Date(`${b.date}T${b.endTime}`) < new Date();
}

export function BookingsClient({ allBookings, reviewedSet }: BookingsClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [courtContext, setCourtContext] = useState<{ courtDbId: number; courtName: string } | null>(null);

  function handleReviewClick(courtDbId: number, courtName: string) {
    setCourtContext({ courtDbId, courtName });
    setDialogOpen(true);
  }

  function handleSubmitted() {
    setDialogOpen(false);
    setCourtContext(null);
    router.refresh();
  }

  const past = allBookings.filter((b) => b.status.toString().toUpperCase() === 'COMPLETED');

  return (
    <>
      {past.map((booking) => {
        const canReview = !reviewedSet.has(booking.courtDbId) && pastEndTime(booking);
        return (
          <BookingCard
            key={booking.id}
            booking={booking}
            canReview={canReview}
            onReviewClick={handleReviewClick}
          />
        );
      })}
      {courtContext && (
        <ReviewDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          courtDbId={courtContext.courtDbId}
          courtName={courtContext.courtName}
          onSubmitted={handleSubmitted}
        />
      )}
    </>
  );
}

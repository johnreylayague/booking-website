'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CustomerBookingDTO } from '@/data/booking-dto';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { BookingCard } from './booking-card';
import { ReviewDialog } from '@/components/shared/review-dialog';
import { pastEndTime } from '../_lib/past-end-time';

interface BookingsClientProps {
  allBookings: CustomerBookingDTO[];
}

export function BookingsClient({ allBookings }: BookingsClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [courtContext, setCourtContext] = useState<{
    courtId: number;
    courtName: string;
    bookingId: string;
  } | null>(null);

  function handleReviewClick(
    courtId: number,
    courtName: string,
    bookingId: string
  ) {
    setCourtContext({ courtId, courtName, bookingId });
    setDialogOpen(true);
  }

  function handleSubmitted() {
    setDialogOpen(false);
    setCourtContext(null);
    router.refresh();
  }

  const past = allBookings.filter((b) => b.status === BookingStatus.COMPLETED);

  return (
    <>
      {past.map((booking) => {
        const canReview = pastEndTime(booking) && !booking.hasReviewed;
        return (
          <BookingCard
            key={booking.uuid}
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
          courtId={courtContext.courtId}
          courtName={courtContext.courtName}
          bookingId={courtContext.bookingId}
          onSubmitted={handleSubmitted}
        />
      )}
    </>
  );
}

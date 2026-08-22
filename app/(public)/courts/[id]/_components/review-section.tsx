'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ReviewBanner } from './review-banner';
import { ReviewDialog } from '@/components/shared/review-dialog';

interface ReviewSectionProps {
  courtId: number;
  courtName: string;
}

export function ReviewSection({ courtId, courtName }: ReviewSectionProps) {
  const [open, setOpen] = useState(true);
  const router = useRouter();

  function handleSubmitted() {
    setOpen(false);
    router.refresh();
  }

  function handleDismiss() {
    setOpen(false);
  }

  return (
    <>
      {open ? (
        <ReviewDialog
          open={open}
          onOpenChange={setOpen}
          courtId={courtId}
          courtName={courtName}
          onSubmitted={handleSubmitted}
          onDismiss={handleDismiss}
        />
      ) : (
        <ReviewBanner
          courtName={courtName}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ReviewBanner } from '@/components/shared/review-banner';
import { ReviewDialog } from '@/components/shared/review-dialog';

interface ReviewSectionProps {
  courtDbId: number;
  courtName: string;
}

export function ReviewSection({ courtDbId, courtName }: ReviewSectionProps) {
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
          courtDbId={courtDbId}
          courtName={courtName}
          onSubmitted={handleSubmitted}
          onDismiss={handleDismiss}
        />
      ) : (
        <ReviewBanner courtName={courtName} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}

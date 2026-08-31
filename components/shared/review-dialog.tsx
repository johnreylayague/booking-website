'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ReviewForm } from '@/components/shared/review-form';

interface ReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courtId: number;
  courtName: string;
  bookingId?: string;
  onSubmitted: () => void;
  onDismiss?: () => void;
}

export function ReviewDialog({
  open,
  onOpenChange,
  courtId,
  courtName,
  bookingId,
  onSubmitted,
  onDismiss,
}: ReviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Write a review for {courtName}</DialogTitle>
        </DialogHeader>
        {bookingId ? (
          <ReviewForm
            courtId={courtId}
            bookingId={bookingId}
            onSubmitted={onSubmitted}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No booking found for this court.
          </p>
        )}
        <div className="flex justify-center pt-2">
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Maybe later
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

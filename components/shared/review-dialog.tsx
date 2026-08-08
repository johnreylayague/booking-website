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
  courtDbId: number;
  courtName: string;
  onSubmitted?: () => void;
  onDismiss?: () => void;
}

export function ReviewDialog({
  open,
  onOpenChange,
  courtDbId,
  courtName,
  onSubmitted,
  onDismiss,
}: ReviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Write a review for {courtName}</DialogTitle>
        </DialogHeader>
        <ReviewForm
          courtDbId={courtDbId}
          courtName={courtName}
          onSubmitted={onSubmitted ?? (() => onOpenChange(false))}
        />
        <div className="flex justify-center pt-2">
          <Button variant="ghost" size="sm" onClick={onDismiss}>
            Maybe later
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

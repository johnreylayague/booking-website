'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StarIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ReviewDialog } from '@/components/shared/review-dialog';

interface PendingReviewsCardProps {
  /** Total count of distinct courts awaiting a review (past-completed bookings with no review yet). */
  count: number;
  /** The soonest court to review — drives the dialog's initial target. */
  firstCourt?: { courtId: number; courtName: string; bookingId: string } | null;
  /** Path to navigate to after the review dialog reports success. */
  onReviewed?: () => void;
}

/**
 * "Pending reviews" card. Shows a count badge and a "Review now" CTA that
 * opens the existing `ReviewDialog` for the next court in line.
 *
 * The card itself is a thin client island so the dialog state can live
 * close to its trigger.
 */
export function PendingReviewsCard({
  count,
  firstCourt,
  onReviewed,
}: PendingReviewsCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const handleReviewed = () => {
    setOpen(false);
    if (onReviewed) {
      onReviewed();
    } else {
      router.refresh();
    }
  };

  const handleOpenChange = () => {
    setOpen(true);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          Pending Reviews
        </CardTitle>
        <StarIcon className="size-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="text-3xl font-bold">{count}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {count === 0
              ? "No pending reviews — you're all caught up."
              : count === 1
                ? 'Court waiting for your review.'
                : `Distinct courts waiting for your review.`}
          </p>
        </div>
        {count > 0 && firstCourt && (
          <Button
            variant="default"
            size="sm"
            onClick={handleOpenChange}
            className="w-full"
          >
            <StarIcon className="size-4 mr-2" />
            Review now
          </Button>
        )}
        {firstCourt && (
          <ReviewDialog
            open={open}
            onOpenChange={setOpen}
            courtId={firstCourt.courtId}
            courtName={firstCourt.courtName}
            bookingId={firstCourt.bookingId}
            onSubmitted={handleReviewed}
          />
        )}
      </CardContent>
    </Card>
  );
}

'use client';

import { Button } from '@/components/ui/button';
import { StarIcon } from 'lucide-react';

interface ReviewBannerProps {
  courtName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional slot for the CTA button — allows parent to override behavior (e.g. link to bookings page). */
  renderWriteReviewButton?: () => React.ReactNode;
}

export function ReviewBanner({
  courtName,
  onOpenChange,
  renderWriteReviewButton,
}: ReviewBannerProps) {
  return (
    <div className="relative overflow-hidden rounded-xl border-2 border-amber-400 bg-linear-to-r from-amber-50 to-orange-50 p-5 dark:from-amber-950/30 dark:to-orange-950/30">
      {/* Decorative star row — top right, subtle */}
      <div className="absolute right-4 top-4 flex gap-1 opacity-40">
        {[...Array(5)].map((_, i) => {
          return (
            <StarIcon
              key={i}
              className="size-4 fill-amber-400 text-amber-400"
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          {/* Star row + heading */}
          <div className="flex items-center gap-2">
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((n) => {
                return (
                  <StarIcon
                    key={n}
                    className="size-4 fill-amber-400 text-amber-400"
                  />
                );
              })}
            </div>
            <span className="text-sm font-medium text-amber-700 dark:text-amber-400">
              How was your visit?
            </span>
          </div>

          {/* Body copy */}
          <p className="text-sm text-muted-foreground">
            You played at{' '}
            <span className="font-medium text-foreground">{courtName}</span> —
            share your experience!
          </p>
          <p className="text-xs text-muted-foreground/70">
            Your review helps other players discover great courts.
          </p>
        </div>

        {/* CTA */}
        {renderWriteReviewButton ? (
          renderWriteReviewButton()
        ) : (
          <Button
            onClick={() => onOpenChange?.(true)}
            className="shrink-0 bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md transition-all hover:shadow-lg hover:scale-105"
            size="lg"
          >
            <StarIcon className="size-4 mr-1.5 fill-current" />
            Write a review
          </Button>
        )}
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { ROUTES } from '@/constants/routes-paths';
import { ReviewBanner } from './review-banner';

interface ReviewSectionProps {
  courtId: number;
  courtName: string;
}

export function ReviewSection({ courtId, courtName }: ReviewSectionProps) {
  return (
    <ReviewBanner
      courtName={courtName}
      renderWriteReviewButton={() => (
        <Link href={ROUTES.CUSTOMER_BOOKINGS}>
          <button
            type="button"
            className="shrink-0 bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md transition-all hover:shadow-lg hover:scale-105 inline-flex items-center justify-center rounded-lg h-10 px-5 text-sm"
          >
            Write a review
          </button>
        </Link>
      )}
    />
  );
}

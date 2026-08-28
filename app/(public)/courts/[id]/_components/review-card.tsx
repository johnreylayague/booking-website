import { StarIcon } from 'lucide-react';
import { formatPhtDate } from '@/utils/date-format';
import type { ReviewDTO } from '@/data/review-dto';

interface ReviewCardProps {
  review: ReviewDTO;
}

export function ReviewCard({ review }: ReviewCardProps) {
  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium">{review.userName}</span>
          <div className="flex items-center gap-1 text-amber-500">
            <StarIcon className="size-4 fill-current" />
            <span className="text-sm font-medium">
              {review.rating.toFixed(1)}
            </span>
          </div>
        </div>
        <span className="text-sm text-muted-foreground">
          {formatPhtDate(new Date(review.createdAt))}
        </span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{review.comment}</p>
    </div>
  );
}

import { Review } from "@/lib/types";
import { StarIcon } from "lucide-react";
import { format } from "date-fns";

interface ReviewCardProps {
  review: Review;
}

export function ReviewCard({ review }: ReviewCardProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((star) => (
            <StarIcon
              key={star}
              className={`size-4 ${
                star <= review.rating
                  ? "fill-primary text-primary"
                  : "stroke-muted-foreground"
              }`}
            />
          ))}
        </div>
        <span className="text-sm font-medium">{review.userName}</span>
        <span className="text-sm text-muted-foreground">
          {format(new Date(review.createdAt), "MMM d, yyyy")}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">{review.comment}</p>
    </div>
  );
}

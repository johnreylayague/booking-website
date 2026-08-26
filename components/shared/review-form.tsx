'use client';

import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Star } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LOGIN_ROUTES, PROTECTED_PREFIXES } from '@/constants/routes';
import { ROUTES } from '@/constants/routes-paths';
import { submitReview } from '@/actions/review-actions';
import {
  reviewFormSchema,
  type ReviewFormData,
} from '@/components/shared/_schemas/review-schema';
import { authClient } from '@/lib/auth-client';
import {
  showErrorToast,
  showFormError,
  showSuccessToast,
} from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface ReviewFormProps {
  courtId: number;
  onSubmitted: () => void;
}

export function ReviewForm({ courtId, onSubmitted }: ReviewFormProps) {
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const [hoveredStar, setHoveredStar] = useState(0);

  const {
    handleSubmit,
    control,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      courtId,
      rating: 0,
      comment: '',
    },
  });

  const comment = watch('comment') ?? '';

  if (!session) {
    return (
      <div className="flex flex-col items-center gap-3 py-4">
        <p className="text-sm text-muted-foreground">
          Log in to write a review
        </p>
        <Link
          href={LOGIN_ROUTES[PROTECTED_PREFIXES.CUSTOMER]}
          className="inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 bg-primary text-primary-foreground hover:bg-primary/80 h-8 gap-1.5 px-2.5"
        >
          Log in
        </Link>
      </div>
    );
  }

  const onSubmit = handleSubmit(async (data: ReviewFormData) => {
    if (data.rating < 1) {
      setError('rating', {
        message: 'Please select a star rating before submitting.',
        type: 'required',
      });
      return;
    }

    try {
      const result = await submitReview({
        courtId: data.courtId,
        rating: data.rating,
        comment: data.comment,
      });

      if (result.type === ActionResult.VALIDATION) {
        Object.entries(result.errors).forEach(([field, messages]) => {
          if (field === 'rating' || field === 'comment') {
            setError(field as keyof ReviewFormData, {
              message: messages.join(' '),
              type: 'server',
            });
          } else {
            showFormError(`${field}: ${messages.join(' ')}`);
          }
        });
        return;
      }
      if (
        result.type === ActionResult.UNEXPECTED ||
        result.type === ActionResult.UNAUTHORIZED ||
        result.type === ActionResult.FORBIDDEN
      ) {
        showErrorToast(result.message);
        return;
      }
      showSuccessToast('Review submitted successfully!');
      onSubmitted();
      router.refresh();
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Controller
        name="courtId"
        control={control}
        render={({ field }) => <input type="hidden" {...field} />}
      />

      <Controller
        name="rating"
        control={control}
        render={({ field, fieldState }) => (
          <div>
            <Label>Rating</Label>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => field.onChange(star)}
                  onMouseEnter={() => setHoveredStar(star)}
                  onMouseLeave={() => setHoveredStar(0)}
                  className="rounded p-0.5 transition-colors hover:bg-muted"
                >
                  <Star
                    className={`size-6 transition-colors ${
                      star <= (hoveredStar || field.value)
                        ? 'fill-current text-amber-500'
                        : 'text-muted-foreground/30'
                    }`}
                  />
                </button>
              ))}
            </div>
            {fieldState.invalid && (
              <p className="mt-1 text-xs text-destructive">
                {fieldState.error?.message}
              </p>
            )}
          </div>
        )}
      />

      <Controller
        name="comment"
        control={control}
        render={({ field }) => (
          <div>
            <Label htmlFor="comment">Comment (optional)</Label>
            <Textarea
              id="comment"
              {...field}
              maxLength={ROUTES.REVIEW_COMMENT_MAX_LENGTH}
              rows={4}
              className="mt-1"
            />
            <div className="mt-1 flex justify-end">
              <span className="text-xs text-muted-foreground">
                {comment.length}/{ROUTES.REVIEW_COMMENT_MAX_LENGTH}
              </span>
            </div>
            {errors.comment && (
              <p className="mt-1 text-xs text-destructive">
                {errors.comment.message}
              </p>
            )}
          </div>
        )}
      />

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Submitting...' : 'Submit review'}
      </Button>
    </form>
  );
}

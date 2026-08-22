import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';

export const reviewFormSchema = z.object({
  courtId: z.number({ message: 'Invalid court' }),
  rating: z
    .number()
    .int()
    .max(5, { message: 'Rating must be between 1 and 5' }),
  comment: z
    .string()
    .max(1000, { message: 'Comment must be 1000 characters or less' })
    .optional(),
});

export type ReviewFormData = z.infer<typeof reviewFormSchema>;

/** Field-level error pairs — each entry is `[fieldName, errorMessages]`. */
export type ReviewFieldErrorEntries = [keyof ReviewFormData, string[]][];

/** Schema for validating submitReview action input. */
export const reviewCreateSchema = z.object({
  courtId: z.number({ message: 'Invalid court' }),
  rating: z
    .number()
    .int()
    .min(1)
    .max(5, { message: 'Rating must be between 1 and 5' }),
  comment: z
    .string()
    .max(1000, { message: 'Comment must be 1000 characters or less' })
    .optional(),
});

export type ReviewCreateData = z.infer<typeof reviewCreateSchema>;

/** Discriminated return type for the `submitReview` server action. */
export type ReviewFormState =
  | {
      type: typeof ActionResult.SUCCESS;
      reviewId: string;
    }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: Record<string, string[]>;
    }
  | {
      type: typeof ActionResult.UNAUTHORIZED;
      message: string;
    }
  | {
      type: typeof ActionResult.FORBIDDEN;
      message: string;
    }
  | {
      type: typeof ActionResult.UNEXPECTED;
      message: string;
    };

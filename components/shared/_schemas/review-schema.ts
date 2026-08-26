import { z } from 'zod';
import {
  ActionResult,
  type SuccessResult,
  type ValidationResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

export const reviewFormSchema = z.object({
  courtId: z.number({ message: 'Invalid court' }),
  rating: z
    .number()
    .int()
    .min(1, { message: 'Please select a star rating before submitting.' })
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
  bookingId: z.string({ message: 'Booking ID is required' }),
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
  | SuccessResult<{ reviewId: string }>
  | ValidationResult<Record<string, string[]>>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

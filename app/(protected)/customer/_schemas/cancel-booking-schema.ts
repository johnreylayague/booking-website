import { z } from 'zod';
import {
  ActionResult,
  type SuccessResult,
  type ValidationResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

// # 1. RHF input schema (zodResolver on client)
export const cancelBookingFormSchema = z.object({
  referenceNumber: z.string().min(1, 'Booking reference is required'),
});
export type CancelBookingFormData = z.infer<typeof cancelBookingFormSchema>;

// # 2. Server-side action input schema (parsed by the action via safeParse)
export const cancelBookingInputSchema = z.object({
  referenceNumber: z.string().min(1),
});
export type CancelBookingInput = z.infer<typeof cancelBookingInputSchema>;

// # 3. Field-error shape — one entry per schema key
export type CancelBookingErrors = {
  [K in keyof CancelBookingInput]?: string[];
};

// # 4. Discriminated union result type — composed from shared per-branch types
export type CancelBookingFormState =
  | SuccessResult<{ referenceNumber: string }>
  | ValidationResult<CancelBookingErrors>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

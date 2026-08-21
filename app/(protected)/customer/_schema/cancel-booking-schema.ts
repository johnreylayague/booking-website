import { z } from 'zod';
import { ActionResult } from '@/lib/utils/action-result';

// # 1. RHF input schema (zodResolver on client)
export const cancelBookingFormSchema = z.object({
  referenceNumber: z
    .string()
    .min(1, 'Booking reference is required'),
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

// # 4. Discriminated union result type — every branch has a 'type' + payload
export type CancelBookingFormState =
  | { type: typeof ActionResult.SUCCESS; data: { referenceNumber: string } }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: CancelBookingErrors;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

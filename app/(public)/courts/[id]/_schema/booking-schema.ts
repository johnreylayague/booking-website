import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';

export const bookingFormSchema = z.object({
  date: z.date({ message: 'Please select a date' }).optional(),
  slot: z
    .object({
      time: z.string(),
      available: z.boolean(),
    })
    .optional(),
  paymentMethod: z.enum(
    {
      GCASH: 'GCASH',
      MAYA: 'MAYA',
      CARD: 'CARD',
    },
    { message: 'Please select a payment method' }
  ),
});

export type BookingFormData = z.infer<typeof bookingFormSchema>;

/** Field-level error pairs — each entry is `[fieldName, errorMessages]`. */
export type BookingFieldErrorEntries = [keyof BookingFormData, string[]][];

/** Schema for validating bookCourt action input. */
export const bookCourtSchema = z.object({
  courtId: z.number({ message: 'Invalid court' }),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Invalid date format' }),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, { message: 'Invalid start time' }),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, { message: 'Invalid end time' }),
  subtotal: z.number().positive({ message: 'Invalid subtotal' }),
  convenienceFee: z
    .number()
    .nonnegative({ message: 'Invalid convenience fee' }),
  total: z.number().positive({ message: 'Invalid total' }),
  paymentMethod: z.enum({
    GCASH: 'GCASH',
    MAYA: 'MAYA',
    CARD: 'CARD',
  }),
  idempotencyKey: z.uuid({ message: 'Invalid idempotency key' }),
});

export type BookingFormState = {
  errors?: {
    date?: string[];
    slot?: string[];
    paymentMethod?: string[];
    form?: string[];
  };
  message?: string;
  success?: boolean;
} | null;

/** Inferred errors shape from `bookCourtSchema` — one entry per field. */
export type BookCourtErrors = {
  [K in keyof z.infer<typeof bookCourtSchema>]?: string[];
};

/** Discriminated return type for the `bookCourt` server action. */
export type BookCourtFormState =
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: BookCourtErrors;
    }
  | {
      type: typeof ActionResult.SUCCESS;
      booking: { referenceNumber: string };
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

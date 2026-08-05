import { z } from 'zod';

export const bookingFormSchema = z.object({
  date: z.date({ message: 'Please select a date' }).optional(),
  slot: z
    .object({
      time: z.string(),
      available: z.boolean(),
    })
    .optional(),
  paymentMethod: z.enum({
    GCASH: 'GCASH',
    MAYA: 'MAYA',
    CARD: 'CARD',
  }, { message: 'Please select a payment method' }),
});

export type BookingFormData = z.infer<typeof bookingFormSchema>;

/** Field-level error pairs — each entry is `[fieldName, errorMessages]`. */
export type BookingFieldErrorEntries = [keyof BookingFormData, string[]][];

/** Schema for validating bookCourt action input. */
export const bookCourtSchema = z.object({
  courtDbId: z.number({ message: 'Invalid court' }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Invalid date format' }),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, { message: 'Invalid start time' }),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, { message: 'Invalid end time' }),
  subtotal: z.number().positive({ message: 'Invalid subtotal' }),
  convenienceFee: z.number().nonnegative({ message: 'Invalid convenience fee' }),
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

/** Inferred errors shape from `bookCourtSchema` — one entry per field, plus `form` for auth/catch-all errors. */
export type BookCourtErrors = {
  [K in keyof z.infer<typeof bookCourtSchema>]?: string[];
} & { form?: string[] };

/** Semantic type of a `bookCourt` result. */
export const BOOK_COURT_RESULT = {
  VALIDATION: 'validation',
  SUCCESS: 'success',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  UNEXPECTED: 'unexpected',
} as const;

export type BookCourtResultType =
  (typeof BOOK_COURT_RESULT)[keyof typeof BOOK_COURT_RESULT];

/** Discriminated return type for the `bookCourt` server action. */
export type BookCourtFormState =
  | {
      type: typeof BOOK_COURT_RESULT.VALIDATION;
      message: string;
      errors: BookCourtErrors;
    }
  | {
      type: typeof BOOK_COURT_RESULT.SUCCESS;
      booking: { referenceNumber: string };
    }
  | {
      type: typeof BOOK_COURT_RESULT.UNAUTHORIZED;
      message: string;
    }
  | {
      type: typeof BOOK_COURT_RESULT.FORBIDDEN;
      message: string;
    }
  | {
      type: typeof BOOK_COURT_RESULT.UNEXPECTED;
      message: string;
    };

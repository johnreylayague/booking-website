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

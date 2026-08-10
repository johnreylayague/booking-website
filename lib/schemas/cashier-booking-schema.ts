import { z } from 'zod';

export const walkInFormSchema = z.object({
  fullName: z.string().min(2, 'Name is too short'),
  phoneNumber: z
    .string()
    .regex(/^\+?\d{7,15}$/, 'Invalid phone')
    .optional()
    .or(z.literal('')),
});
export type WalkInFormData = z.infer<typeof walkInFormSchema>;

export const paymentFormSchema = z
  .object({
    method: z.enum(['CASH', 'GCASH', 'MAYA', 'CARD']),
    cashTendered: z.string().optional(),
    paymentReference: z.string().max(64, 'Reference too long').optional(),
  })
  .refine(
    (d) => (d.method === 'CASH' ? !!d.cashTendered : true),
    { message: 'Cash tendered is required', path: ['cashTendered'] }
  )
  .refine(
    (d) => (d.method !== 'CASH' ? !!d.paymentReference : true),
    { message: 'Reference is required', path: ['paymentReference'] }
  );
export type PaymentFormData = z.infer<typeof paymentFormSchema>;

export const searchCustomerInputSchema = z.object({
  q: z.string().min(1).max(50),
});

export const createWalkInInputSchema = walkInFormSchema;

export const createCashierBookingInputSchema = z
  .object({
    courtUuid: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startTime: z.string().regex(/^\d{2}:\d{2}$/),
    endTime: z.string().regex(/^\d{2}:\d{2}$/),
    duration: z.number().int().min(1).max(12),
    idempotencyKey: z.string().min(16),
    userUuid: z.string().optional(),
    walkInCustomerUuid: z.string().optional(),
    paymentMethod: z.enum(['CASH', 'GCASH', 'MAYA', 'CARD']),
    cashTendered: z.number().nonnegative().optional(),
    paymentReference: z.string().max(64).optional(),
  })
  .refine(
    (d) => Boolean(d.userUuid) !== Boolean(d.walkInCustomerUuid),
    { message: 'Exactly one of userUuid or walkInCustomerUuid is required' }
  )
  .refine(
    (d) => (d.paymentMethod === 'CASH' ? d.cashTendered !== undefined : true),
    { message: 'cashTendered is required for CASH' }
  )
  .refine(
    (d) => (d.paymentMethod !== 'CASH' ? !!d.paymentReference : true),
    { message: 'paymentReference is required for non-CASH' }
  );

export type CreateCashierBookingInput = z.infer<typeof createCashierBookingInputSchema>;
export type CreateCashierBookingErrors = {
  [K in keyof CreateCashierBookingInput]?: string[];
};

export type CreateCashierBookingResult =
  | { type: 'SUCCESS'; booking: { referenceNumber: string; uuid: string; total: number } }
  | { type: 'VALIDATION'; message: string; errors: CreateCashierBookingErrors }
  | { type: 'CONFLICT'; message: string; conflictingHours?: string[] }
  | { type: 'UNEXPECTED'; message: string };

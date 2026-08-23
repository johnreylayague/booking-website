import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';

// # 1. RHF input schema (zodResolver on client)
export const sportTypeFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  description: z.string().optional(),
});
export type SportTypeFormData = z.infer<typeof sportTypeFormSchema>;

// # 2. Server-side input schema (parsed by action via safeParse)
export const sportTypeInputSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
});
export type SportTypeInput = z.infer<typeof sportTypeInputSchema>;

// # 3. Field-error shape — one entry per schema key
export type SportTypeErrors = {
  [K in keyof SportTypeInput]?: string[];
};

// # 4. Discriminated union result type for add/update
export type SportTypeFormState =
  | {
      type: typeof ActionResult.SUCCESS;
      sportType: { uuid: string; name: string };
    }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: SportTypeErrors;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

// # 5. Delete-specific discriminated union
export type SportTypeDeleteState =
  | { type: typeof ActionResult.SUCCESS; uuid: string }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: { form?: string[] };
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

import { z } from 'zod';
import {
  ActionResult,
  type SuccessResult,
  type ValidationResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

// ─── RHF input schema (friendly messages) ─────────────────────────────────────
// hours: RHF checkboxes already coerce to numbers; schema validates array shape.
// Range validation (0..23, max 24) is enforced server-side via InputSchema.
export const operatingHoursFormSchema = z.object({
  courtUuid: z.string().min(1, 'Court is required'),
  dayOfWeek: z.number().int().min(0).max(6),
  hours: z.array(z.number()).max(24),
  closed: z.boolean(),
});
export type OperatingHoursFormData = z.infer<typeof operatingHoursFormSchema>;

// ─── Server input schema (strict messages) ───────────────────────────────────
export const operatingHoursInputSchema = z.object({
  courtUuid: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  hours: z.array(z.coerce.number().int().min(0).max(23)).max(24),
  closed: z.preprocess(
    (v) => (v === 'true' ? true : v === 'false' ? false : Boolean(v)),
    z.boolean()
  ),
});
export type OperatingHoursInput = z.infer<typeof operatingHoursInputSchema>;

export type OperatingHoursErrors = {
  [K in keyof OperatingHoursInput]?: string[];
};

export type OperatingHoursFormState =
  | SuccessResult<null>
  | ValidationResult<OperatingHoursErrors>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

import { z } from 'zod';
import { ActionResult } from '@/lib/utils/action-result';

// ─── RHF input schema (friendly messages) ─────────────────────────────────────
const hoursPreprocess = (val: unknown): number[] => {
  if (Array.isArray(val)) return val.map(Number);
  if (val == null || val === '') return [];
  return [Number(val)];
};

export const operatingHoursFormSchema = z.object({
  courtUuid: z.string().min(1, 'Court is required'),
  dayOfWeek: z.number().int().min(0).max(6),
  hours: z.preprocess(
    hoursPreprocess,
    z.array(z.number().int().min(0).max(23)).max(24)
  ),
  closed: z.boolean(),
});
export type OperatingHoursFormData = z.infer<typeof operatingHoursFormSchema>;

// ─── Server input schema (strict messages) ───────────────────────────────────
export const operatingHoursInputSchema = z.object({
  courtUuid: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  hours: z.array(z.coerce.number().int().min(0).max(23)).max(24),
  closed: z.coerce.boolean(),
});
export type OperatingHoursInput = z.infer<typeof operatingHoursInputSchema>;

export type OperatingHoursErrors = {
  [K in keyof OperatingHoursInput]?: string[];
};

export type OperatingHoursFormState =
  | { type: typeof ActionResult.SUCCESS }
  | { type: typeof ActionResult.VALIDATION; message: string; errors: OperatingHoursErrors }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

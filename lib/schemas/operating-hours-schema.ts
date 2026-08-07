import { z } from 'zod';

export const operatingHoursFormSchema = z.object({
  courtUuid: z.string().min(1, 'Court is required'),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  openTime: z.string().regex(
    /^([01]\d|2[0-3]):([0-5]\d)$/,
    'Invalid time format (HH:mm)'
  ),
  closeTime: z.string().regex(
    /^([01]\d|2[0-3]):([0-5]\d)$/,
    'Invalid time format (HH:mm)'
  ),
  closed: z.boolean(),
}).refine(
  (data) => {
    if (data.closed) return true;
    return data.openTime < data.closeTime;
  },
  {
    message: 'Open time must be before close time',
    path: ['closeTime'],
  }
);

export type OperatingHoursFormData = z.infer<typeof operatingHoursFormSchema>;

export type OperatingHoursFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;

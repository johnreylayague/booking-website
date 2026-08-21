import { z } from 'zod';
import { ActionResult } from '@/lib/utils/action-result';

// # 1. RHF input schema (zodResolver on client) — uses friendly messages
export const courtFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  sportTypeUuid: z.string().min(1, 'Sport is required'),
  venueUuid: z.string().min(1, 'Venue is required'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  pricePerHour: z
    .string()
    .min(1, 'Price is required')
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
      message: 'Price must be a positive number',
    }),
  /**
   * Images — client sends a JSON-stringified `string[]` of URLs (existing kept + new uploads).
   * Server parses this string and writes the array directly to Prisma as `Court.images Json`.
   * On Add: final array is parsed JSON + file URLs appended.
   * On Edit: `[...existingImages, ...newFileUrls]`.
   */
  images: z.string(),
  amenities: z.string(),
  rules: z.string(),
  location: z.string(),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
});

export type CourtFormData = z.infer<typeof courtFormSchema>;

// # 2. Server-side input schema (parsed by action via safeParse) — no friendly messages
export const courtInputSchema = z.object({
  name: z.string().min(2),
  sportTypeUuid: z.string().min(1),
  venueUuid: z.string().min(1),
  description: z.string().min(10),
  pricePerHour: z
    .string()
    .min(1)
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
      message: 'Invalid price',
    }),
  images: z.string(),
  amenities: z.string(),
  rules: z.string(),
  location: z.string(),
  latitude: z.string().optional(),
  longitude: z.string().optional(),
});

export type CourtInput = z.infer<typeof courtInputSchema>;

// # 3. Field-error shape — one entry per schema key
export type CourtErrors = {
  [K in keyof CourtInput]?: string[];
};

// # 4. Discriminated union result type for add/update
export type CourtFormState =
  | { type: typeof ActionResult.SUCCESS; court: { uuid: string; name: string } }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: CourtErrors;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

// # 5. Delete-specific discriminated union
export type CourtDeleteState =
  | { type: typeof ActionResult.SUCCESS; uuid: string }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: { form?: string[] };
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

/**
 * Parse `CourtFormData` lat/lng strings into a `Court.coordinates` JSON
 * value. Returns `undefined` when neither field is set (the form is valid
 * without coordinates — the seed/parent venue provides the fallback).
 */
export function parseCourtCoordinates(
  data: CourtFormData
): { lat: number; lng: number } | undefined {
  const latStr = data.latitude?.trim();
  const lngStr = data.longitude?.trim();
  if (!latStr || !lngStr) return undefined;
  const lat = parseFloat(latStr);
  const lng = parseFloat(lngStr);
  if (isNaN(lat) || isNaN(lng)) return undefined;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return undefined;
  return { lat, lng };
}

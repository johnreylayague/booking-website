import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';

// # 1. RHF input schema (zodResolver on client) — uses friendly messages.
const coordinatesRefinement = (raw: string | undefined): boolean => {
  if (!raw || raw.trim() === '') return true; // optional
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as { lat?: unknown }).lat !== 'number' ||
      typeof (parsed as { lng?: unknown }).lng !== 'number' ||
      !Number.isFinite((parsed as { lat: number }).lat) ||
      !Number.isFinite((parsed as { lng: number }).lng)
    ) {
      return false;
    }
    const { lat, lng } = parsed as { lat: number; lng: number };
    return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  } catch {
    return false;
  }
};

export const venueFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  location: z.string().min(2, 'Location must be at least 2 characters'),
  coordinates: z.string().optional().refine(coordinatesRefinement, {
    message:
      'Coordinates must be a valid {lat, lng} JSON object within valid range',
  }),
});
export type VenueFormData = z.infer<typeof venueFormSchema>;

// # 2. Server-side input schema (parsed by action via safeParse).
export const venueInputSchema = z.object({
  name: z.string().min(2),
  address: z.string().min(5),
  location: z.string().min(2),
  coordinates: z.string().optional().refine(coordinatesRefinement, {
    message:
      'Coordinates must be a valid {lat, lng} JSON object within valid range',
  }),
});
export type VenueInput = z.infer<typeof venueInputSchema>;

// # 3. Field-error shape — one entry per schema key.
export type VenueErrors = {
  [K in keyof VenueInput]?: string[];
};

// # 4. Discriminated union result types — declared here because the form
// # imports them directly. The schema file owns input + result shape together
// # for legacy `lib/schemas/` files; new co-located schemas follow the
// # `form-action-pattern` note and declare them in the action file.
export type VenueFormState =
  | {
      type: typeof ActionResult.SUCCESS;
      venue: { uuid: string; name: string };
    }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: VenueErrors;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export type VenueDeleteState =
  | { type: typeof ActionResult.SUCCESS; uuid: string }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: { form?: string[] };
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';

// # 1. RHF input schema (zodResolver on client)
export const venueFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  location: z.string().min(2, 'Location must be at least 2 characters'),
  coordinates: z.string().optional(),
});
export type VenueFormData = z.infer<typeof venueFormSchema>;

// # 2. Server-side input schema (parsed by action via safeParse)
export const venueInputSchema = z.object({
  name: z.string().min(2),
  address: z.string().min(5),
  location: z.string().min(2),
  coordinates: z.string().optional(),
});
export type VenueInput = z.infer<typeof venueInputSchema>;

// # 3. Field-error shape — one entry per schema key
export type VenueErrors = {
  [K in keyof VenueInput]?: string[];
};

// # 4. Discriminated union result type for add/update (mirrors BookCourtFormState)
export type VenueFormState =
  | { type: typeof ActionResult.SUCCESS; venue: { uuid: string; name: string } }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: VenueErrors;
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

// # 5. Delete-specific discriminated union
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

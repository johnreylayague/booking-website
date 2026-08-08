import { z } from "zod";
import { ActionResult } from "@/lib/utils/action-result";

export const courtFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  sportTypeUuid: z.string().min(1, "Sport is required"),
  venueUuid: z.string().min(1, "Venue is required"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  pricePerHour: z
    .string()
    .min(1, "Price is required")
    .refine((v) => !isNaN(parseFloat(v)) && parseFloat(v) >= 0, {
      message: "Price must be a positive number",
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
});

export type CourtFormData = z.infer<typeof courtFormSchema>;

export type CourtFormState =
  // Field-level validation errors (from Zod / business-rule checks)
  | { errors: Record<string, string[]> }
  | { errors: Record<string, string[]>; message: string }
  // Success — no type discriminant needed (old callers check .success)
  | { message?: string; success: true }
  // Discriminated error branches
  | { type: typeof ActionResult.FORBIDDEN; message: string }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string }
  | null;

import { z } from "zod";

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
  images: z.string(),
  amenities: z.string(),
  rules: z.string(),
  location: z.string(),
});

export type CourtFormData = z.infer<typeof courtFormSchema>;

export type CourtFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;

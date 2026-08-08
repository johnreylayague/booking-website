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
  latitude: z.string().optional(),
  longitude: z.string().optional(),
});

export type CourtFormData = z.infer<typeof courtFormSchema>;

export type CourtFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;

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
import { z } from 'zod';

export const venueFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  address: z.string().min(5, 'Address must be at least 5 characters'),
  location: z.string().min(2, 'Location must be at least 2 characters'),
  coordinates: z.string().optional(),
});

export type VenueFormData = z.infer<typeof venueFormSchema>;

export type VenueFormState = {
  errors?: Record<string, string[]>;
  message?: string;
  success?: boolean;
} | null;

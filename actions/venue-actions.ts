'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';
import {
  venueInputSchema,
  type VenueInput,
  type VenueFormState,
  type VenueDeleteState,
} from '@/lib/schemas/venue-schema';
import { ROUTES } from '@/constants/routes-paths';
import {
  addVenue as addVenueService,
  deleteVenue as deleteVenueService,
  updateVenue as updateVenueService,
} from '@/services/admin-venue-service';

export async function addVenue(data: VenueInput): Promise<VenueFormState> {
  const parsed = venueInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const result = await addVenueService(parsed.data);

  if (result.type === ActionResult.SUCCESS) {
    revalidatePath(ROUTES.ADMIN_VENUES);
    return {
      type: ActionResult.SUCCESS,
      venue: result.venue,
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: result.message };
  }
  if (result.type === ActionResult.VALIDATION) {
    return {
      type: ActionResult.VALIDATION,
      message: result.message,
      // Service-level VALIDATION is coordinate-specific; merge into the
      // schema-shaped error bag so the form can surface it on `coordinates`.
      errors: { coordinates: result.errors.coordinates },
    };
  }
  console.error('addVenue failed:', result.message);
  return { type: ActionResult.UNEXPECTED, message: result.message };
}

export async function updateVenue(
  venueUuid: string,
  data: VenueInput
): Promise<VenueFormState> {
  const parsed = venueInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const result = await updateVenueService(venueUuid, parsed.data);

  if (result.type === ActionResult.SUCCESS) {
    revalidatePath(ROUTES.ADMIN_VENUES);
    return {
      type: ActionResult.SUCCESS,
      venue: result.venue,
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: result.message };
  }
  if (result.type === ActionResult.VALIDATION) {
    return {
      type: ActionResult.VALIDATION,
      message: result.message,
      errors: { coordinates: result.errors.coordinates },
    };
  }
  console.error('updateVenue failed:', result.message);
  return { type: ActionResult.UNEXPECTED, message: result.message };
}

export async function deleteVenue(
  venueUuid: string
): Promise<VenueDeleteState> {
  const result = await deleteVenueService(venueUuid);

  if (result.type === ActionResult.SUCCESS) {
    revalidatePath(ROUTES.ADMIN_VENUES);
    return { type: ActionResult.SUCCESS, uuid: result.uuid };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return { type: ActionResult.UNAUTHORIZED, message: result.message };
  }
  if (result.type === ActionResult.VALIDATION) {
    return {
      type: ActionResult.VALIDATION,
      message: result.message,
      errors: result.errors,
    };
  }
  console.error('deleteVenue failed:', result.message);
  return { type: ActionResult.UNEXPECTED, message: result.message };
}

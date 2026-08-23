'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { ActionResult } from '@/utils/action-result';
import {
  venueInputSchema,
  type VenueInput,
  type VenueFormState,
  type VenueDeleteState,
} from '@/app/(protected)/admin/venues/_schemas/venue-schema';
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
      data: { venue: result.data.venue },
      message: result.message,
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: result.message,
    };
  }
  console.error('addVenue failed:', result.message);
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message: result.message,
  };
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
      data: { venue: result.data.venue },
      message: result.message,
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: result.message,
    };
  }
  console.error('updateVenue failed:', result.message);
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message: result.message,
  };
}

export async function deleteVenue(
  venueUuid: string
): Promise<VenueDeleteState> {
  const result = await deleteVenueService(venueUuid);

  if (result.type === ActionResult.SUCCESS) {
    revalidatePath(ROUTES.ADMIN_VENUES);
    return {
      type: ActionResult.SUCCESS,
      data: { uuid: result.data.uuid },
      message: result.message,
    };
  }
  if (result.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: result.message,
    };
  }
  if (result.type === ActionResult.NOT_FOUND) {
    // Map missing-resource to form-level validation so the dialog can surface it.
    return {
      type: ActionResult.VALIDATION,
      message: result.message,
      errors: { form: [result.message] },
    };
  }
  if (result.type === ActionResult.BUSINESS_RULE_VIOLATION) {
    // "Has active bookings" — surface as form-level validation error.
    return {
      type: ActionResult.VALIDATION,
      message: result.message,
      errors: { form: [result.message] },
    };
  }
  console.error('deleteVenue failed:', result.message);
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message: result.message,
  };
}

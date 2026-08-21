'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';
import {
  venueInputSchema,
  type VenueInput,
  type VenueFormState,
  type VenueDeleteState,
} from '@/app/(protected)/admin/venues/_schema/venue-schema';
import { requireAuth } from '@/actions/auth-actions';
import { ROUTES } from '@/constants/routes-paths';

async function getVenueDbId(uuid: string): Promise<number> {
  const venue = await prisma.venue.findUnique({ where: { uuid } });
  if (!venue) throw new Error('Venue not found');
  return venue.id;
}

/**
 * Parse and validate a venue coordinates JSON string.
 * Returns:
 *   - `undefined` when the input is empty/absent (coordinates are optional).
 *   - `{ lat, lng }` when the input is a valid `{lat:number, lng:number}` within range.
 *   - `'invalid_json'` when the string fails JSON.parse.
 *   - `'invalid_format'` when parsed value is wrong shape, non-numeric, or out of range.
 */
function parseVenueCoordinates(
  raw: string | undefined,
): { lat: number; lng: number } | undefined | 'invalid_json' | 'invalid_format' {
  if (!raw) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return 'invalid_json';
  }
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof (parsed as Record<string, unknown>).lat !== 'number' ||
    typeof (parsed as Record<string, unknown>).lng !== 'number' ||
    !Number.isFinite((parsed as Record<string, unknown>).lat) ||
    !Number.isFinite((parsed as Record<string, unknown>).lng)
  ) {
    return 'invalid_format';
  }
  const lat = (parsed as Record<string, unknown>).lat as number;
  const lng = (parsed as Record<string, unknown>).lng as number;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return 'invalid_format';
  }
  return { lat, lng };
}

function coordinatesValidationError(
  result: ReturnType<typeof parseVenueCoordinates>,
) {
  if (result === 'invalid_json') {
    return {
      type: ActionResult.VALIDATION,
      message: 'Invalid coordinates format',
      errors: { coordinates: ['Invalid JSON format'] },
    };
  }
  return {
    type: ActionResult.VALIDATION,
    message: 'Invalid coordinates format',
    errors: { coordinates: ['Coordinates must be numbers within valid range'] },
  };
}

export async function addVenue(
  data: VenueInput
): Promise<VenueFormState> {
  await requireAuth();

  const parsed = venueInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const coordsResult = parseVenueCoordinates(parsed.data.coordinates);
    if (coordsResult === 'invalid_json' || coordsResult === 'invalid_format') {
      return coordinatesValidationError(coordsResult);
    }
    const coordinates = coordsResult;

    const venue = await prisma.venue.create({
      data: {
        name: parsed.data.name,
        address: parsed.data.address,
        location: parsed.data.location,
        coordinates: coordinates ? JSON.stringify(coordinates) : null,
      },
    });

    revalidatePath(ROUTES.ADMIN_VENUES);

    return {
      type: ActionResult.SUCCESS,
      venue: { uuid: venue.uuid, name: venue.name },
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: error.message,
      };
    }
    console.error('addVenue failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function updateVenue(
  venueUuid: string,
  data: VenueInput
): Promise<VenueFormState> {
  await requireAuth();

  const parsed = venueInputSchema.safeParse(data);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  try {
    const coordsResult = parseVenueCoordinates(parsed.data.coordinates);
    if (coordsResult === 'invalid_json' || coordsResult === 'invalid_format') {
      return coordinatesValidationError(coordsResult);
    }
    const coordinates = coordsResult;

    const venue = await prisma.venue.update({
      where: { uuid: venueUuid },
      data: {
        name: parsed.data.name,
        address: parsed.data.address,
        location: parsed.data.location,
        coordinates: coordinates ? JSON.stringify(coordinates) : null,
      },
    });

    revalidatePath(ROUTES.ADMIN_VENUES);

    return {
      type: ActionResult.SUCCESS,
      venue: { uuid: venue.uuid, name: venue.name },
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: error.message,
      };
    }
    console.error('updateVenue failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function deleteVenue(
  venueUuid: string
): Promise<VenueDeleteState> {
  await requireAuth();

  try {
    // Pre-check: refuse if any bookings exist on courts under this venue
    const venueDbId = await getVenueDbId(venueUuid);
    const bookingExists = await prisma.booking.findFirst({
      where: { court: { venueId: venueDbId } },
    });

    if (bookingExists) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Cannot delete venue with existing bookings',
        errors: { form: ['This venue has active bookings and cannot be deleted.'] },
      };
    }

    await prisma.venue.delete({
      where: { uuid: venueUuid },
    });

    revalidatePath(ROUTES.ADMIN_VENUES);

    return { type: ActionResult.SUCCESS, uuid: venueUuid };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return {
        type: ActionResult.UNAUTHORIZED,
        message: 'Please log in to continue',
      };
    }
    if (error instanceof ForbiddenError) {
      return {
        type: ActionResult.FORBIDDEN,
        message: error.message,
      };
    }
    console.error('deleteVenue failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

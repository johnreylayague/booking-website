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
} from '@/lib/schemas/venue-schema';
import { requireAuth } from '@/actions/auth-actions';

async function getVenueDbId(uuid: string): Promise<number> {
  const venue = await prisma.venue.findUnique({ where: { uuid } });
  if (!venue) throw new Error('Venue not found');
  return venue.id;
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
    let coordinates: { lat: number; lng: number } | undefined;
    if (parsed.data.coordinates) {
      try {
        coordinates = JSON.parse(parsed.data.coordinates) as {
          lat: number;
          lng: number;
        };
      } catch {
        return {
          type: ActionResult.VALIDATION,
          message: 'Invalid coordinates format',
          errors: { coordinates: ['Invalid JSON format'] },
        };
      }
    }

    const venue = await prisma.venue.create({
      data: {
        name: parsed.data.name,
        address: parsed.data.address,
        location: parsed.data.location,
        coordinates,
      },
    });

    revalidatePath('/admin/venues');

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
    let coordinates: { lat: number; lng: number } | undefined;
    if (parsed.data.coordinates) {
      try {
        coordinates = JSON.parse(parsed.data.coordinates) as {
          lat: number;
          lng: number;
        };
      } catch {
        return {
          type: ActionResult.VALIDATION,
          message: 'Invalid coordinates format',
          errors: { coordinates: ['Invalid JSON format'] },
        };
      }
    }

    const venue = await prisma.venue.update({
      where: { uuid: venueUuid },
      data: {
        name: parsed.data.name,
        address: parsed.data.address,
        location: parsed.data.location,
        coordinates,
      },
    });

    revalidatePath('/admin/venues');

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

    revalidatePath('/admin/venues');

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

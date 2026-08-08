'use server';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  venueFormSchema,
  type VenueFormState,
} from '@/lib/schemas/venue-schema';
import { requireAuth } from '@/actions/auth-actions';

export async function addVenue(formData: FormData): Promise<VenueFormState> {
  await requireAuth();
  const rawData = {
    name: formData.get('name'),
    address: formData.get('address'),
    location: formData.get('location'),
    coordinates: formData.get('coordinates'),
  };

  const result = venueFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    let coordinates: { lat: number; lng: number } | undefined;
    if (data.coordinates) {
      try {
        coordinates = JSON.parse(data.coordinates) as { lat: number; lng: number };
      } catch {
        return { errors: { coordinates: ['Invalid coordinates JSON format'] } };
      }
    }

    await prisma.venue.create({
      data: {
        name: data.name,
        address: data.address,
        location: data.location,
        coordinates,
      },
    });

    revalidatePath('/admin/venues');

    return { message: 'Venue created successfully', success: true };
  } catch (error) {
    console.error('Venue operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}

export async function updateVenue(
  venueUuid: string,
  formData: FormData
): Promise<VenueFormState> {
  await requireAuth();
  const rawData = {
    name: formData.get('name'),
    address: formData.get('address'),
    location: formData.get('location'),
    coordinates: formData.get('coordinates'),
  };

  const result = venueFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    let coordinates: { lat: number; lng: number } | undefined;
    if (data.coordinates) {
      try {
        coordinates = JSON.parse(data.coordinates) as { lat: number; lng: number };
      } catch {
        return { errors: { coordinates: ['Invalid coordinates JSON format'] } };
      }
    }

    await prisma.venue.update({
      where: { uuid: venueUuid },
      data: {
        name: data.name,
        address: data.address,
        location: data.location,
        coordinates,
      },
    });

    revalidatePath('/admin/venues');

    return { message: 'Venue updated successfully', success: true };
  } catch (error) {
    console.error('Venue operation failed:', error);
    return { errors: { form: ['An error occurred. Please try again.'] } };
  }
}

export async function deleteVenue(
  venueUuid: string
): Promise<{ success: true } | { success: false; error: string }> {
  await requireAuth();

  // Pre-check: refuse if any bookings exist on courts under this venue
  const bookingExists = await prisma.booking.findFirst({
    where: { court: { venueId: await getVenueDbId(venueUuid) } },
  });

  if (bookingExists) {
    return {
      success: false,
      error: 'Cannot delete venue with existing bookings',
    };
  }

  await prisma.venue.delete({
    where: { uuid: venueUuid },
  });

  revalidatePath('/admin/venues');

  return { success: true };
}

async function getVenueDbId(uuid: string): Promise<number> {
  const venue = await prisma.venue.findUnique({ where: { uuid } });
  if (!venue) throw new Error('Venue not found');
  return venue.id;
}

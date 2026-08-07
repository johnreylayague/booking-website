'use server';

import { getSportTypeByUuid, getVenueByUuid } from '@/lib/queries/court';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  courtFormSchema,
  type CourtFormState,
} from '@/lib/schemas/court-schema';
import { requireAuth } from '@/actions/auth-actions';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { ActionResult } from '@/lib/utils/action-result';

interface AddCourtData {
  name: string;
  sportTypeId: number;
  venueId: number;
  description: string;
  pricePerHour: number;
  images: string[];
  amenities: string[];
  rules: string[];
  location: string;
  operatingHours: {
    dayOfWeek: number;
    openTime: string;
    closeTime: string;
    closed: boolean;
  }[];
}

interface UpdateCourtData {
  name: string;
  sportTypeId: number;
  venueId: number;
  description: string;
  pricePerHour: number;
  images: string[];
  amenities: string[];
  rules: string[];
  location: string;
}

export async function addCourt(formData: FormData): Promise<CourtFormState> {
  await requireAuth();
  const rawData = {
    name: formData.get('name'),
    sportTypeUuid: formData.get('sportTypeUuid'),
    venueUuid: formData.get('venueUuid'),
    description: formData.get('description'),
    pricePerHour: formData.get('pricePerHour'),
    images: formData.get('images'),
    amenities: formData.get('amenities'),
    rules: formData.get('rules'),
    location: formData.get('location'),
  };

  const result = courtFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    const sportTypeDbRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeDbRecord) {
      return { errors: { sportTypeUuid: ['Sport type not found'] } };
    }
    const sportTypeId = sportTypeDbRecord.id;

    const venueDbRecord = await getVenueByUuid(data.venueUuid);
    if (!venueDbRecord) {
      return { errors: { venueUuid: ['Venue not found'] } };
    }
    const venueId = venueDbRecord.id;

    const pricePerHour = parseFloat(data.pricePerHour);
    const images = data.images
      ? data.images.split(',').map((s) => s.trim())
      : [];
    const amenities = data.amenities
      ? data.amenities.split(',').map((s) => s.trim())
      : [];
    const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];

    const operatingHours = [
      { dayOfWeek: 0, openTime: '08:00', closeTime: '20:00', closed: true },
      { dayOfWeek: 1, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 2, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 3, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 4, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 5, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 6, openTime: '06:00', closeTime: '22:00', closed: false },
    ];

    await prisma.court.create({
      data: {
        name: data.name,
        sportTypeId,
        venueId,
        description: data.description,
        pricePerHour,
        images,
        amenities,
        rules,
        location: data.location,
        operatingHours: {
          create: operatingHours.map((oh) => ({
            dayOfWeek: oh.dayOfWeek,
            openTime: new Date(`1970-01-01T${oh.openTime}:00`),
            closeTime: new Date(`1970-01-01T${oh.closeTime}:00`),
            closed: oh.closed,
          })),
        },
      },
    });

    revalidatePath('/admin/courts');

    return { message: 'Court created successfully', success: true };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Session expired. Please sign in again.' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: 'You do not have permission to manage courts.' };
    }
    console.error('Court operation failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }
}

export async function updateCourt(
  courtUuid: string,
  formData: FormData
): Promise<CourtFormState> {
  await requireAuth();
  const rawData = {
    name: formData.get('name'),
    sportTypeUuid: formData.get('sportTypeUuid'),
    venueUuid: formData.get('venueUuid'),
    description: formData.get('description'),
    pricePerHour: formData.get('pricePerHour'),
    images: formData.get('images'),
    amenities: formData.get('amenities'),
    rules: formData.get('rules'),
    location: formData.get('location'),
  };

  const result = courtFormSchema.safeParse(rawData);

  if (!result.success) {
    return { errors: z.flattenError(result.error).fieldErrors };
  }

  const data = result.data;

  try {
    const sportTypeDbRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeDbRecord) {
      return { errors: { sportTypeUuid: ['Sport type not found'] } };
    }
    const sportTypeId = sportTypeDbRecord.id;

    const venueDbRecord = await getVenueByUuid(data.venueUuid);
    if (!venueDbRecord) {
      return { errors: { venueUuid: ['Venue not found'] } };
    }
    const venueId = venueDbRecord.id;

    const pricePerHour = parseFloat(data.pricePerHour);
    const images = data.images ? data.images.split(',').map((s) => s.trim()) : [];
    const amenities = data.amenities
      ? data.amenities.split(',').map((s) => s.trim())
      : [];
    const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];

    await prisma.court.update({
      where: { uuid: courtUuid },
      data: {
        name: data.name,
        sportTypeId,
        venueId,
        description: data.description,
        pricePerHour,
        images,
        amenities,
        rules,
        location: data.location,
      },
    });

    revalidatePath('/admin/courts');

    return { message: 'Court updated successfully', success: true };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Session expired. Please sign in again.' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: 'You do not have permission to manage courts.' };
    }
    console.error('Court operation failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }
}

export async function deleteCourt(
  courtUuid: string
): Promise<{ success: true } | { type: typeof ActionResult.FORBIDDEN; message: string } | { type: typeof ActionResult.UNAUTHORIZED; message: string } | { type: typeof ActionResult.UNEXPECTED; message: string }> {
  try {
    await requireAuth();
    await prisma.court.delete({
      where: { uuid: courtUuid },
    });

    revalidatePath('/admin/courts');

    return { success: true };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { type: ActionResult.UNAUTHORIZED, message: 'Session expired. Please sign in again.' };
    }
    if (error instanceof ForbiddenError) {
      return { type: ActionResult.FORBIDDEN, message: 'You do not have permission to delete this court.' };
    }
    console.error('Court operation failed:', error);
    return { type: ActionResult.UNEXPECTED, message: 'An error occurred. Please try again.' };
  }
}

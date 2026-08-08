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
import { saveFile, validateImage, deleteFile } from '@/lib/storage/upload';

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

    // Handle image files + JSON-stringified URL list.
    // Server reads JSON list first (form transport); falls back to split-string for plain-URL input.
    const rawJsonList = data.images; // JSON-stringified string[] from form
    let parsedUrls: string[] = [];
    if (rawJsonList) {
      try {
        parsedUrls = JSON.parse(rawJsonList) as string[];
      } catch {
        parsedUrls = rawJsonList.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }

    // Collect new file uploads
    const newUrls: string[] = [];
    const imageFiles = formData.getAll('images') as File[];
    const validationErrors: string[] = [];

    for (const file of imageFiles) {
      if (!file || file.size === 0) continue; // skip empty slots
      const error = validateImage(file);
      if (error) {
        validationErrors.push(error);
      } else {
        const url = await saveFile(file);
        newUrls.push(url);
      }
    }

    if (validationErrors.length > 0) {
      return { errors: { images: validationErrors } };
    }

    const images = [...parsedUrls, ...newUrls];
    if (images.length > 8) {
      return { errors: { images: ['Maximum 8 images per court.'] } };
    }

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

    // Edit merge: existingImages (kept URLs) + new file uploads.
    const existingImagesRaw = formData.getAll('existingImages') as string[];
    const existingImages = existingImagesRaw.filter(Boolean);

    const rawJsonList = data.images;
    let parsedUrls: string[] = [];
    if (rawJsonList) {
      try {
        parsedUrls = JSON.parse(rawJsonList) as string[];
      } catch {
        parsedUrls = rawJsonList.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }

    const newUrls: string[] = [];
    const imageFiles = formData.getAll('images') as File[];
    const validationErrors: string[] = [];

    for (const file of imageFiles) {
      if (!file || file.size === 0) continue;
      const error = validateImage(file);
      if (error) {
        validationErrors.push(error);
      } else {
        const url = await saveFile(file);
        newUrls.push(url);
      }
    }

    if (validationErrors.length > 0) {
      return { errors: { images: validationErrors } };
    }

    const images = [...existingImages, ...parsedUrls, ...newUrls];

    // Delete removed images from Cloudinary
    const current = await prisma.court.findUnique({
      where: { uuid: courtUuid },
      select: { images: true },
    });
    const currentImages = ((current?.images as string[]) ?? []).filter(
      (u: string) => !images.includes(u),
    );
    if (currentImages.length > 0) {
      await Promise.all(
        currentImages.map((u: string) => deleteFile(u).catch(() => {})),
      );
    }
    if (images.length > 8) {
      return { errors: { images: ['Maximum 8 images per court.'] } };
    }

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

    // Fetch images before deleting the court so we can delete them from Cloudinary
    const court = await prisma.court.findUnique({
      where: { uuid: courtUuid },
      select: { images: true },
    });

    const urls = ((court?.images as string[]) ?? []) as string[];
    await Promise.all(urls.map((u: string) => deleteFile(u).catch(() => {})));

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

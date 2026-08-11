'use server';

import { getSportTypeByUuid, getVenueByUuid } from '@/lib/queries/court';
import { parseJsonStringArray } from '@/data/court-dto';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  courtInputSchema,
  parseCourtCoordinates,
  type CourtFormState,
  type CourtDeleteState,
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
  coordinates?: { lat: number; lng: number };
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
  coordinates?: { lat: number; lng: number };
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
    // FormData.get returns null when the field is absent. Zod 4's `.optional()`
    // rejects null, so coerce absent values to undefined.
    latitude: formData.get('latitude')?.toString() ?? undefined,
    longitude: formData.get('longitude')?.toString() ?? undefined,
  };

  const parsed = courtInputSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const sportTypeDbRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeDbRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Sport type not found',
        errors: { sportTypeUuid: ['Sport type not found'] },
      };
    }
    const sportTypeId = sportTypeDbRecord.id;

    const venueDbRecord = await getVenueByUuid(data.venueUuid);
    if (!venueDbRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Venue not found',
        errors: { venueUuid: ['Venue not found'] },
      };
    }
    const venueId = venueDbRecord.id;

    const pricePerHour = parseFloat(data.pricePerHour);

    // Handle image files + JSON-stringified URL list.
    // Server reads JSON list first (form transport); falls back to split-string for plain-URL input.
    const rawJsonList = data.images;
    let parsedUrls: string[] = [];
    if (rawJsonList) {
      try {
        parsedUrls = JSON.parse(rawJsonList) as string[];
      } catch {
        parsedUrls = rawJsonList
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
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
      return {
        type: ActionResult.VALIDATION,
        message: 'Image validation failed',
        errors: { images: validationErrors },
      };
    }

    const images = [...parsedUrls, ...newUrls];
    if (images.length > 8) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Maximum 8 images per court',
        errors: { images: ['Maximum 8 images per court.'] },
      };
    }

    const amenities = data.amenities
      ? data.amenities.split(',').map((s) => s.trim())
      : [];
    const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];
    const coordinates = parseCourtCoordinates(data);

    const operatingHours = [
      { dayOfWeek: 0, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 1, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 2, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 3, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 4, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 5, openTime: '06:00', closeTime: '22:00', closed: false },
      { dayOfWeek: 6, openTime: '06:00', closeTime: '22:00', closed: false },
    ];

    const court = await prisma.court.create({
      data: {
        name: data.name,
        sportTypeId,
        venueId,
        description: data.description,
        pricePerHour,
        images: JSON.stringify(images),
        amenities: JSON.stringify(amenities),
        rules: JSON.stringify(rules),
        location: data.location,
        ...(coordinates ? { coordinates: JSON.stringify(coordinates) } : {}),
        operatingHours: {
          create: operatingHours.map((oh) => ({
            dayOfWeek: oh.dayOfWeek,
            // Parse as PHT (trailing "+08:00") — @db.Time is read back with
            // getHourPht() in data/dto-helpers.ts:28.
            openTime: new Date(`1970-01-01T${oh.openTime}:00+08:00`),
            closeTime: new Date(`1970-01-01T${oh.closeTime}:00+08:00`),
            closed: oh.closed,
          })),
        },
      },
      include: { operatingHours: true },
    });

    if (court.operatingHours.length !== 7) {
      return {
        type: ActionResult.UNEXPECTED,
        message: 'Court created with unexpected operating hours. Please contact support.',
      };
    }

    revalidatePath('/admin/courts');
    revalidatePath('/admin/operating-hours');
    revalidatePath('/cashier/pos');
    revalidatePath('/cashier/bookings');

    return {
      type: ActionResult.SUCCESS,
      court: { uuid: court.uuid, name: court.name },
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
    console.error('addCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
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
    // FormData.get returns null when the field is absent. Zod 4's `.optional()`
    // rejects null, so coerce absent values to undefined.
    latitude: formData.get('latitude')?.toString() ?? undefined,
    longitude: formData.get('longitude')?.toString() ?? undefined,
  };

  const parsed = courtInputSchema.safeParse(rawData);
  if (!parsed.success) {
    return {
      type: ActionResult.VALIDATION,
      message: 'Please fix the highlighted fields',
      errors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const data = parsed.data;

  try {
    const sportTypeDbRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeDbRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Sport type not found',
        errors: { sportTypeUuid: ['Sport type not found'] },
      };
    }
    const sportTypeId = sportTypeDbRecord.id;

    const venueDbRecord = await getVenueByUuid(data.venueUuid);
    if (!venueDbRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Venue not found',
        errors: { venueUuid: ['Venue not found'] },
      };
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
        parsedUrls = rawJsonList
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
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
      return {
        type: ActionResult.VALIDATION,
        message: 'Image validation failed',
        errors: { images: validationErrors },
      };
    }

    const images = [...existingImages, ...parsedUrls, ...newUrls];

    // Delete removed images from Cloudinary
    const current = await prisma.court.findUnique({
      where: { uuid: courtUuid },
      select: { images: true },
    });
    const currentImages = parseJsonStringArray(current?.images).filter(
      (u: string) => !images.includes(u)
    );
    if (currentImages.length > 0) {
      await Promise.all(
        currentImages.map((u: string) => deleteFile(u).catch(() => {}))
      );
    }
    if (images.length > 8) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Maximum 8 images per court',
        errors: { images: ['Maximum 8 images per court.'] },
      };
    }

    const amenities = data.amenities
      ? data.amenities.split(',').map((s) => s.trim())
      : [];
    const rules = data.rules ? data.rules.split(',').map((s) => s.trim()) : [];
    const coordinates = parseCourtCoordinates(data);

    const court = await prisma.court.update({
      where: { uuid: courtUuid },
      data: {
        name: data.name,
        sportTypeId,
        venueId,
        description: data.description,
        pricePerHour,
        images: JSON.stringify(images),
        amenities: JSON.stringify(amenities),
        rules: JSON.stringify(rules),
        location: data.location,
        ...(coordinates ? { coordinates: JSON.stringify(coordinates) } : {}),
      },
    });

    revalidatePath('/admin/courts');

    return {
      type: ActionResult.SUCCESS,
      court: { uuid: court.uuid, name: court.name },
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
    console.error('updateCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function deleteCourt(
  courtUuid: string
): Promise<CourtDeleteState> {
  await requireAuth();

  try {
    // Fetch images before deleting the court so we can delete them from Cloudinary
    const court = await prisma.court.findUnique({
      where: { uuid: courtUuid },
      select: { images: true },
    });

    const urls = parseJsonStringArray(court?.images);
    await Promise.all(urls.map((u: string) => deleteFile(u).catch(() => {})));

    await prisma.court.delete({
      where: { uuid: courtUuid },
    });

    revalidatePath('/admin/courts');

    return { type: ActionResult.SUCCESS, uuid: courtUuid };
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
    console.error('deleteCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      message: 'An error occurred. Please try again.',
    };
  }
}

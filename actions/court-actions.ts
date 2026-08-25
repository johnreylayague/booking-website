'use server';

import {
  getSportTypeByUuidForAdmin as getSportTypeByUuid,
  getVenueByUuidForAdmin as getVenueByUuid,
  parseJsonStringArrayForAdmin as parseJsonStringArray,
} from '@/services/admin-court-service';
import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  courtInputSchema,
  parseCourtCoordinates,
  type CourtFormState,
  type CourtDeleteState,
} from '@/app/(protected)/admin/courts/_schemas/court-schema';
import { requirePermission } from '@/services/permission-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { ActionResult } from '@/utils/action-result';
import { saveFile, validateImage, deleteFile } from '@/services/upload';
import { ROUTES } from '@/constants/routes-paths';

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
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: perm.message,
    };
  }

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
    const sportTypeRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Sport type not found',
        errors: { sportTypeUuid: ['Sport type not found'] },
      };
    }
    const sportTypeId = sportTypeRecord.id;

    const venueRecord = await getVenueByUuid(data.venueUuid);
    if (!venueRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Venue not found',
        errors: { venueUuid: ['Venue not found'] },
      };
    }
    const venueId = venueRecord.id;

    const pricePerHour = parseFloat(data.pricePerHour);

    // Handle image files + JSON-stringified URL list.
    // Server reads JSON list first (form transport); falls back to split-string for plain-URL input.
    const rawJsonList = data.images;
    let parsedUrls: string[] = [];
    if (rawJsonList) {
      parsedUrls = JSON.parse(rawJsonList) as string[];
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

    const DEFAULT_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6..22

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
          create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            closed: false,
            slots: {
              create: DEFAULT_HOURS.map((hour) => ({ hour })),
            },
          })),
        },
      },
      include: { operatingHours: { include: { slots: true } } },
    });

    if (court.operatingHours.length !== 7) {
      return {
        type: ActionResult.UNEXPECTED,
        data: null,
        message:
          'Court created with unexpected operating hours. Please contact support.',
      };
    }

    revalidatePath(ROUTES.ADMIN_COURTS);
    revalidatePath(ROUTES.ADMIN_OPERATING_HOURS);
    revalidatePath(ROUTES.CASHIER_POS);
    revalidatePath(ROUTES.CASHIER_BOOKINGS);

    return {
      type: ActionResult.SUCCESS,
      data: { uuid: court.uuid, name: court.name },
      message: `Court "${court.name}" created.`,
    };
  } catch (error) {
    console.error('addCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function updateCourt(
  courtUuid: string,
  formData: FormData
): Promise<CourtFormState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: perm.message,
    };
  }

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
    const sportTypeRecord = await getSportTypeByUuid(data.sportTypeUuid);
    if (!sportTypeRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Sport type not found',
        errors: { sportTypeUuid: ['Sport type not found'] },
      };
    }
    const sportTypeId = sportTypeRecord.id;

    const venueRecord = await getVenueByUuid(data.venueUuid);
    if (!venueRecord) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Venue not found',
        errors: { venueUuid: ['Venue not found'] },
      };
    }
    const venueId = venueRecord.id;

    const pricePerHour = parseFloat(data.pricePerHour);

    // Edit merge: existingImages (kept URLs) + new file uploads.
    const existingImagesRaw = formData.getAll('existingImages') as string[];
    const existingImages = existingImagesRaw.filter(Boolean);

    const rawJsonList = data.images;
    let parsedUrls: string[] = [];
    if (rawJsonList) {
      parsedUrls = JSON.parse(rawJsonList) as string[];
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

    revalidatePath(ROUTES.ADMIN_COURTS);

    return {
      type: ActionResult.SUCCESS,
      data: { uuid: court.uuid, name: court.name },
      message: `Court "${court.name}" updated.`,
    };
  } catch (error) {
    console.error('updateCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

export async function deleteCourt(
  courtUuid: string
): Promise<CourtDeleteState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type === ActionResult.UNAUTHORIZED) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: perm.message,
    };
  }
  if (perm.type === ActionResult.FORBIDDEN) {
    return {
      type: ActionResult.FORBIDDEN,
      data: null,
      message: perm.message,
    };
  }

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

    revalidatePath(ROUTES.ADMIN_COURTS);

    return {
      type: ActionResult.SUCCESS,
      data: { uuid: courtUuid },
      message: 'Court deleted.',
    };
  } catch (error) {
    console.error('deleteCourt failed:', error);
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'An error occurred. Please try again.',
    };
  }
}

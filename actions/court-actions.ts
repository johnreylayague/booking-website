'use server';

import {
  getSportTypeByUuid,
  getVenueByUuid,
  parseJsonStringArray,
  createCourtForAdmin,
  updateCourtForAdmin,
  findCourtImagesForAdmin,
  deleteCourtForAdmin,
} from '@/services/admin-court-service';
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
import { deleteFile } from '@/services/cloudinary-upload-server-service';
import { ROUTES } from '@/constants/routes-paths';

export async function addCourt(formData: FormData): Promise<CourtFormState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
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

  const images = parsedUrls;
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

  const result = await createCourtForAdmin({
    name: data.name,
    sportTypeId,
    venueId,
    description: data.description,
    pricePerHour,
    images,
    amenities,
    rules,
    location: data.location,
    coordinates,
  });

  if (result.type !== ActionResult.SUCCESS) return result;

  const court = result.data;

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
}

export async function updateCourt(
  courtUuid: string,
  formData: FormData
): Promise<CourtFormState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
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

  const images = [...existingImages, ...parsedUrls];

  // Delete removed images from Cloudinary
  const current = await findCourtImagesForAdmin(courtUuid);
  if (current.type !== ActionResult.SUCCESS) return current;
  const currentImages = parseJsonStringArray(current.data?.images).filter(
    (u: string) => !images.includes(u)
  );
  if (currentImages.length > 0) {
    await Promise.all(currentImages.map((u: string) => deleteFile(u)));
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

  const result = await updateCourtForAdmin(courtUuid, {
    name: data.name,
    sportTypeId,
    venueId,
    description: data.description,
    pricePerHour,
    images,
    amenities,
    rules,
    location: data.location,
    coordinates,
  });

  if (result.type !== ActionResult.SUCCESS) return result;

  const court = result.data;

  revalidatePath(ROUTES.ADMIN_COURTS);

  return {
    type: ActionResult.SUCCESS,
    data: { uuid: court.uuid, name: court.name },
    message: `Court "${court.name}" updated.`,
  };
}

export async function deleteCourt(
  courtUuid: string
): Promise<CourtDeleteState> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) {
    return perm;
  }

  try {
    // Fetch images before deleting the court so we can delete them from Cloudinary
    const court = await findCourtImagesForAdmin(courtUuid);
    if (court.type !== ActionResult.SUCCESS) return court;

    const urls = parseJsonStringArray(court.data?.images);
    await Promise.all(urls.map((u: string) => deleteFile(u)));

    const deleteResult = await deleteCourtForAdmin(courtUuid);
    if (deleteResult.type !== ActionResult.SUCCESS) {
      if (deleteResult.type === ActionResult.BUSINESS_RULE_VIOLATION) {
        return {
          type: ActionResult.VALIDATION,
          message: deleteResult.message,
          errors: { form: [deleteResult.message] },
        };
      }
      return deleteResult;
    }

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

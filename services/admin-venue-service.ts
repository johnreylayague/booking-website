import 'server-only';
import type { Venue } from '@/data/venue-dto';
import {
  createVenue,
  deleteVenueByUuid,
  findVenueDbIdByUuid,
  getVenuesPaginated,
  updateVenueByUuid,
  venueHasBookings,
} from '@/data/venue-dto';
import { getSessionUserDTO } from '@/data/auth';
import { ActionResult } from '@/utils/action-result';
import type { VenueInput } from '@/lib/schemas/venue-schema';

export interface AdminVenuePageData {
  venues: Venue[];
  total: number;
  totalPages: number;
}

export type GetAdminVenuePageDataResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: AdminVenuePageData;
      message: string;
    }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminVenuePageData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminVenuePageDataResult> {
  try {
    const result = await getVenuesPaginated(params);
    return {
      type: ActionResult.SUCCESS,
      data: {
        venues: result.items,
        total: result.total,
        totalPages: result.totalPages,
      },
      message: 'Venues loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message: `getAdminVenuePageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Write use-cases — auth + coordinate parsing + DTO delegation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parse and validate a venue coordinates JSON string.
 * Returns:
 *   - `undefined` when the input is empty/absent (coordinates are optional).
 *   - `{ lat, lng }` when the input is a valid `{lat:number, lng:number}` within range.
 *   - `'invalid_json'` when the string fails JSON.parse.
 *   - `'invalid_format'` when parsed value is wrong shape, non-numeric, or out of range.
 */
function parseVenueCoordinates(
  raw: string | undefined
):
  { lat: number; lng: number } | undefined | 'invalid_json' | 'invalid_format' {
  if (!raw) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return 'invalid_json';
  }
  interface ParsedCoords {
    lat: number;
    lng: number;
  }
  const coords = parsed as ParsedCoords;
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    typeof coords.lat !== 'number' ||
    typeof coords.lng !== 'number' ||
    !Number.isFinite(coords.lat) ||
    !Number.isFinite(coords.lng)
  ) {
    return 'invalid_format';
  }
  const { lat, lng } = coords;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return 'invalid_format';
  }
  return { lat, lng };
}

/** Add-venue result — mirrors `VenueFormState` SUCCESS/VALIDATION/UNAUTHORIZED/UNEXPECTED branches. */
export type AddVenueResult =
  | {
      type: typeof ActionResult.SUCCESS;
      venue: { uuid: string; name: string };
    }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: { coordinates?: string[] };
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function addVenue(input: VenueInput): Promise<AddVenueResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
  }

  const coordsResult = parseVenueCoordinates(input.coordinates);
  if (coordsResult === 'invalid_json' || coordsResult === 'invalid_format') {
    return {
      type: ActionResult.VALIDATION,
      message: 'Invalid coordinates format',
      errors: {
        coordinates: [
          coordsResult === 'invalid_json'
            ? 'Invalid JSON format'
            : 'Coordinates must be numbers within valid range',
        ],
      },
    };
  }

  try {
    const venue = await createVenue({
      name: input.name,
      address: input.address,
      location: input.location,
      coordinates: coordsResult ? JSON.stringify(coordsResult) : null,
    });
    return {
      type: ActionResult.SUCCESS,
      venue,
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/** Update-venue result — same shape as AddVenueResult. */
export type UpdateVenueResult = AddVenueResult;

export async function updateVenue(
  venueUuid: string,
  input: VenueInput
): Promise<UpdateVenueResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
  }

  const coordsResult = parseVenueCoordinates(input.coordinates);
  if (coordsResult === 'invalid_json' || coordsResult === 'invalid_format') {
    return {
      type: ActionResult.VALIDATION,
      message: 'Invalid coordinates format',
      errors: {
        coordinates: [
          coordsResult === 'invalid_json'
            ? 'Invalid JSON format'
            : 'Coordinates must be numbers within valid range',
        ],
      },
    };
  }

  try {
    const venue = await updateVenueByUuid(venueUuid, {
      name: input.name,
      address: input.address,
      location: input.location,
      coordinates: coordsResult ? JSON.stringify(coordsResult) : null,
    });
    return {
      type: ActionResult.SUCCESS,
      venue,
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

/** Delete-venue result — VALIDATION branch carries a `form` key when blocked by existing bookings. */
export type DeleteVenueResult =
  | { type: typeof ActionResult.SUCCESS; uuid: string }
  | {
      type: typeof ActionResult.VALIDATION;
      message: string;
      errors: { form: string[] };
    }
  | { type: typeof ActionResult.UNAUTHORIZED; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function deleteVenue(
  venueUuid: string
): Promise<DeleteVenueResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return { type: ActionResult.UNAUTHORIZED, message: 'Unauthorized' };
  }

  try {
    // Pre-check: refuse if any bookings exist on courts under this venue.
    const venueId = await findVenueDbIdByUuid(venueUuid);
    if (venueId === null) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Venue not found',
        errors: { form: ['Venue not found.'] },
      };
    }

    if (await venueHasBookings(venueId)) {
      return {
        type: ActionResult.VALIDATION,
        message: 'Cannot delete venue with existing bookings',
        errors: {
          form: ['This venue has active bookings and cannot be deleted.'],
        },
      };
    }

    await deleteVenueByUuid(venueUuid);
    return { type: ActionResult.SUCCESS, uuid: venueUuid };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

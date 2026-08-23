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
import {
  ActionResult,
  BusinessRuleViolationResult,
  NotFoundResult,
  SuccessResult,
  UnexpectedResult,
  UnauthorizedResult,
} from '@/utils/action-result';
import type { VenueInput } from '@/app/(protected)/admin/venues/_schemas/venue-schema';

export interface AdminVenuePageData {
  venues: Venue[];
  total: number;
  totalPages: number;
}

export type GetAdminVenuePageDataResult =
  SuccessResult<AdminVenuePageData> | UnexpectedResult;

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
      data: null,
      message: `getAdminVenuePageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Write use-cases — auth + inline coord parse + DTO delegation.
// Coordinate JSON shape/range is enforced by `venueInputSchema`; the service
// trusts the schema and parses inline.
// ─────────────────────────────────────────────────────────────────────────────

export type AddVenueResult =
  | SuccessResult<{ venue: { uuid: string; name: string } }>
  | UnauthorizedResult
  | UnexpectedResult;

export async function addVenue(input: VenueInput): Promise<AddVenueResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: 'Unauthorized',
    };
  }

  // Schema already validates JSON shape + range; inline parse is safe.
  const coordinates = input.coordinates ? input.coordinates : null;

  try {
    const venue = await createVenue({
      name: input.name,
      address: input.address,
      location: input.location,
      coordinates,
    });
    return {
      type: ActionResult.SUCCESS,
      data: { venue },
      message: 'Venue created.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

export type UpdateVenueResult = AddVenueResult;

export async function updateVenue(
  venueUuid: string,
  input: VenueInput
): Promise<UpdateVenueResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: 'Unauthorized',
    };
  }

  const coordinates = input.coordinates ? input.coordinates : null;

  try {
    const venue = await updateVenueByUuid(venueUuid, {
      name: input.name,
      address: input.address,
      location: input.location,
      coordinates,
    });
    return {
      type: ActionResult.SUCCESS,
      data: { venue },
      message: 'Venue updated.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

export type DeleteVenueResult =
  | SuccessResult<{ uuid: string }>
  | NotFoundResult
  | BusinessRuleViolationResult
  | UnauthorizedResult
  | UnexpectedResult;

export async function deleteVenue(
  venueUuid: string
): Promise<DeleteVenueResult> {
  const session = await getSessionUserDTO();
  if (!session) {
    return {
      type: ActionResult.UNAUTHORIZED,
      data: null,
      message: 'Unauthorized',
    };
  }

  try {
    // Pre-check: refuse if any bookings exist on courts under this venue.
    const venueId = await findVenueDbIdByUuid(venueUuid);
    if (venueId === null) {
      return {
        type: ActionResult.NOT_FOUND,
        data: null,
        message: `Venue not found: ${venueUuid}`,
      };
    }

    if (await venueHasBookings(venueId)) {
      return {
        type: ActionResult.BUSINESS_RULE_VIOLATION,
        data: null,
        message: 'This venue has active bookings and cannot be deleted.',
      };
    }

    await deleteVenueByUuid(venueUuid);
    return {
      type: ActionResult.SUCCESS,
      data: { uuid: venueUuid },
      message: 'Venue deleted.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

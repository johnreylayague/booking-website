import 'server-only';
import type { CourtDTO } from '@/data/court-dto';
import type { PaginationParams } from '@/types/pagination';
import type { VenueOption } from '@/data/venue-dto';
import type { SportTypeOption } from '@/data/sport-type-dto';
import {
  getCourts,
  getSportTypeByUuid,
  getVenueByUuid,
  parseJsonStringArray,
  createCourtRecord,
  updateCourtRecord,
  findCourtImages,
  deleteCourtRecord,
  type CreateCourtInput,
  type UpdateCourtInput,
} from '@/data/court-dto';
import { getVenues } from '@/data/venue-dto';
import { getSportTypes } from '@/data/sport-type-dto';
import { ActionResult } from '@/utils/action-result';

export interface AdminCourtsPageData {
  courts: CourtDTO[];
  total: number;
  totalPages: number;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export type GetAdminCourtsPageDataResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: AdminCourtsPageData;
      message: string;
    }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminCourtsPageData(
  params: PaginationParams
): Promise<GetAdminCourtsPageDataResult> {
  try {
    const [courtsResult, venues, sportTypes] = await Promise.all([
      getCourts(params),
      getVenues(),
      getSportTypes(),
    ]);
    return {
      type: ActionResult.SUCCESS,
      data: {
        courts: courtsResult.items,
        total: courtsResult.total,
        totalPages: courtsResult.totalPages,
        venues,
        sportTypes,
      },
      message: 'Courts loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message: `getAdminCourtsPageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Look up a sport type by its public UUID — used by `addCourt`/`updateCourt`
 * to validate the FK before writing.
 */
export const getSportTypeByUuidForAdmin = getSportTypeByUuid;

/**
 * Look up a venue by its public UUID — used by `addCourt`/`updateCourt`
 * to validate the FK before writing.
 */
export const getVenueByUuidForAdmin = getVenueByUuid;

/**
 * Parse a JSON-string column into a string array. The data layer applies this
 * to read paths; admin-court actions read raw `prisma.court.findUnique` rows
 * for image-cleanup work, so they need it directly. Re-exported here so the
 * action layer does not reach into `data/`.
 */
export const parseJsonStringArrayForAdmin = parseJsonStringArray;

/**
 * Write a new court + operating-hours grid. Wraps `data/court-dto.createCourtRecord`
 * so the action layer doesn't touch prisma directly.
 */
export const createCourtForAdmin = createCourtRecord;

/**
 * Update a court row by uuid. Wraps `data/court-dto.updateCourtRecord`.
 */
export const updateCourtForAdmin = (uuid: string, input: UpdateCourtInput) =>
  updateCourtRecord(uuid, input);

/**
 * Fetch the JSON-string image column for a court. Wraps
 * `data/court-dto.findCourtImages`.
 */
export const findCourtImagesForAdmin = findCourtImages;

/**
 * Delete a court row by uuid. Wraps `data/court-dto.deleteCourtRecord`.
 */
export const deleteCourtForAdmin = deleteCourtRecord;

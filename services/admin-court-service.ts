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

// ─────────────────────────────────────────────────────────────────────────────
// Write-side helpers — option B (service functions) for actions to call
// without reaching into prisma directly. Action layer wraps in try/catch and
// returns its own result union.
// ─────────────────────────────────────────────────────────────────────────────

export async function createCourtForAdmin(input: CreateCourtInput) {
  return createCourtRecord(input);
}

export async function updateCourtForAdmin(
  uuid: string,
  input: UpdateCourtInput
) {
  return updateCourtRecord(uuid, input);
}

export async function findCourtImagesForAdmin(uuid: string) {
  return findCourtImages(uuid);
}

export async function deleteCourtForAdmin(uuid: string) {
  return deleteCourtRecord(uuid);
}

// ─────────────────────────────────────────────────────────────────────────────
// Read-side helpers — option A (plain re-export). No logic to add; the
// action layer handles errors.
// ─────────────────────────────────────────────────────────────────────────────

export { getSportTypeByUuid, getVenueByUuid, parseJsonStringArray };

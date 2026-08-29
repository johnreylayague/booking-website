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
import { requirePermission } from '@/services/permission-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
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
  | { type: typeof ActionResult.UNAUTHORIZED; data: null; message: string }
  | { type: typeof ActionResult.FORBIDDEN; data: null; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminCourtsPageData(
  params: PaginationParams
): Promise<GetAdminCourtsPageDataResult> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) return perm;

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
// returns its own result union. Permission check here is defense-in-depth —
// the action layer checks first; requirePermission is cached so re-checks
// within the same request are free.
// ─────────────────────────────────────────────────────────────────────────────

export async function createCourtForAdmin(input: CreateCourtInput) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return createCourtRecord(input);
}

export async function updateCourtForAdmin(
  uuid: string,
  input: UpdateCourtInput
) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return updateCourtRecord(uuid, input);
}

export async function findCourtImagesForAdmin(uuid: string) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return findCourtImages(uuid);
}

export async function deleteCourtForAdmin(uuid: string) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return deleteCourtRecord(uuid);
}

// ─────────────────────────────────────────────────────────────────────────────
// Read-side helpers — option A (plain re-export). No logic to add; the
// action layer handles errors.
// ─────────────────────────────────────────────────────────────────────────────

export { getSportTypeByUuid, getVenueByUuid, parseJsonStringArray };

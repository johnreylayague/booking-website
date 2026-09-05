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
import { PERMISSIONS } from '@/constants/permissions';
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
  const perm = await requirePermission(PERMISSIONS.PAGES_ADMIN_COURTS);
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

import type { Court } from '@/prisma/generated/prisma/client';
import type { Prisma } from '@/prisma/generated/prisma/client';
import type {
  UnauthorizedResult,
  ForbiddenResult,
  UnexpectedResult,
} from '@/utils/action-result';

function unexpected(error: unknown): UnexpectedResult {
  return {
    type: ActionResult.UNEXPECTED,
    data: null,
    message: error instanceof Error ? error.message : String(error),
  };
}

// ─── createCourtForAdmin ─────────────────────────────────────────────────────

type CourtWithOperatingHours = Prisma.CourtGetPayload<{
  include: { operatingHours: { include: { slots: true } } };
}>;

export type CreateCourtForAdminResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: CourtWithOperatingHours;
      message: string;
    }
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function createCourtForAdmin(
  input: CreateCourtInput
): Promise<CreateCourtForAdminResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_ADMIN_COURTS);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const court = await createCourtRecord(input);
    return {
      type: ActionResult.SUCCESS,
      data: court as CourtWithOperatingHours,
      message: `Court "${court.name}" created.`,
    };
  } catch (error) {
    return unexpected(error);
  }
}

// ─── updateCourtForAdmin ─────────────────────────────────────────────────────

export type UpdateCourtForAdminResult =
  | { type: typeof ActionResult.SUCCESS; data: Court; message: string }
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function updateCourtForAdmin(
  uuid: string,
  input: UpdateCourtInput
): Promise<UpdateCourtForAdminResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_ADMIN_COURTS);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const court = await updateCourtRecord(uuid, input);
    return {
      type: ActionResult.SUCCESS,
      data: court,
      message: `Court "${court.name}" updated.`,
    };
  } catch (error) {
    return unexpected(error);
  }
}

// ─── findCourtImagesForAdmin ─────────────────────────────────────────────────

export type FindCourtImagesForAdminResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: { images: string | null } | null;
      message: string;
    }
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function findCourtImagesForAdmin(
  uuid: string
): Promise<FindCourtImagesForAdminResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_ADMIN_COURTS);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    const images = await findCourtImages(uuid);
    return {
      type: ActionResult.SUCCESS,
      data: images,
      message: 'Court images loaded.',
    };
  } catch (error) {
    return unexpected(error);
  }
}

// ─── deleteCourtForAdmin ────────────────────────────────────────────────────

export type DeleteCourtForAdminResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: { uuid: string };
      message: string;
    }
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export async function deleteCourtForAdmin(
  uuid: string
): Promise<DeleteCourtForAdminResult> {
  const perm = await requirePermission(PERMISSIONS.PAGES_ADMIN_COURTS);
  if (perm.type !== ActionResult.SUCCESS) return perm;

  try {
    await deleteCourtRecord(uuid);
    return {
      type: ActionResult.SUCCESS,
      data: { uuid },
      message: 'Court deleted.',
    };
  } catch (error) {
    return unexpected(error);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Read-side helpers — option A (plain re-export). No logic to add; the
// action layer handles errors.
// ─────────────────────────────────────────────────────────────────────────────

export { getSportTypeByUuid, getVenueByUuid, parseJsonStringArray };

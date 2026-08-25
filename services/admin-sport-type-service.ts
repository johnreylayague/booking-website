import 'server-only';
import type { SportType } from '@/data/sport-type-dto';
import {
  getSportTypesPaginated,
  findSportTypeIdByUuid,
  createSportTypeRecord,
  updateSportTypeRecord,
  courtExistsForSportType,
  deleteSportTypeRecord,
} from '@/data/sport-type-dto';
import { ActionResult } from '@/utils/action-result';

/**
 * Write-side helpers — option B. Action wraps in try/catch.
 */
export async function createSportTypeForAdmin(input: {
  name: string;
  description: string | null;
}) {
  return createSportTypeRecord(input);
}

export async function updateSportTypeForAdmin(
  uuid: string,
  input: { name: string; description: string | null }
) {
  return updateSportTypeRecord(uuid, input);
}

export async function deleteSportTypeForAdmin(uuid: string) {
  return deleteSportTypeRecord(uuid);
}

/**
 * Read-side — option A (plain re-export).
 */
export { findSportTypeIdByUuid, courtExistsForSportType };

export interface AdminSportTypePageData {
  sportTypes: SportType[];
  total: number;
  totalPages: number;
}

export type GetAdminSportTypePageDataResult =
  | {
      type: typeof ActionResult.SUCCESS;
      data: AdminSportTypePageData;
      message: string;
    }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminSportTypePageData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminSportTypePageDataResult> {
  try {
    const result = await getSportTypesPaginated(params);
    return {
      type: ActionResult.SUCCESS,
      data: {
        sportTypes: result.items,
        total: result.total,
        totalPages: result.totalPages,
      },
      message: 'Sport types loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message: `getAdminSportTypePageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

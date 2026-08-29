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
import { requirePermission } from '@/services/permission-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { ActionResult } from '@/utils/action-result';

/**
 * Write-side helpers — option B. Action wraps in try/catch.
 * Defense-in-depth: action layer checks first; requirePermission is cached.
 */
export async function createSportTypeForAdmin(input: {
  name: string;
  description: string | null;
}) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return createSportTypeRecord(input);
}

export async function updateSportTypeForAdmin(
  uuid: string,
  input: { name: string; description: string | null }
) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
  return updateSportTypeRecord(uuid, input);
}

export async function deleteSportTypeForAdmin(uuid: string) {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) throw new Error(perm.message);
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
  | { type: typeof ActionResult.UNAUTHORIZED; data: null; message: string }
  | { type: typeof ActionResult.FORBIDDEN; data: null; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminSportTypePageData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminSportTypePageDataResult> {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) return perm;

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

import 'server-only';
import type { SportType } from '@/data/sport-type-dto';
import { getSportTypesPaginated } from '@/data/sport-type-dto';
import { ActionResult } from '@/lib/utils/action-result';

export interface AdminSportTypePageData {
  sportTypes: SportType[];
  total: number;
  totalPages: number;
}

export type GetAdminSportTypePageDataResult =
  | { type: typeof ActionResult.SUCCESS; data: AdminSportTypePageData; message: string }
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

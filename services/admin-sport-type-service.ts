import 'server-only';
import type { PaginatedResult } from '@/data/dto-types';
import type { SportType } from '@/data/sport-type-dto';
import { QueryError } from '@/lib/errors';
import { getSportTypesPaginated } from '@/data/sport-type-dto';

export interface AdminSportTypePageData {
  sportTypes: SportType[];
  total: number;
  totalPages: number;
}

export async function getAdminSportTypePageData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<AdminSportTypePageData> {
  let result: PaginatedResult<SportType>;

  try {
    result = await getSportTypesPaginated(params);
  } catch (error) {
    throw new QueryError(
      `getAdminSportTypePageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return {
    sportTypes: result.items,
    total: result.total,
    totalPages: result.totalPages,
  };
}

import 'server-only';
import type { Court, PaginatedResult, PaginationParams } from '@/lib/types';
import type { VenueOption } from '@/lib/queries/venue';
import type { SportTypeOption } from '@/lib/queries/sport-type';
import { QueryError } from '@/lib/errors';
import { getCourts } from '@/lib/queries/court';
import { getVenues } from '@/lib/queries/venue';
import { getSportTypes } from '@/lib/queries/sport-type';

export interface AdminCourtsPageData {
  courts: Court[];
  total: number;
  totalPages: number;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export async function getAdminCourtsPageData(params: PaginationParams): Promise<AdminCourtsPageData> {
  let courtsResult: PaginatedResult<Court>;
  let venues: VenueOption[];
  let sportTypes: SportTypeOption[];

  try {
    [courtsResult, venues, sportTypes] = await Promise.all([
      getCourts(params),
      getVenues(),
      getSportTypes(),
    ]);
  } catch (error) {
    throw new QueryError(
      `getAdminCourtsPageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return {
    courts: courtsResult.items,
    total: courtsResult.total,
    totalPages: courtsResult.totalPages,
    venues,
    sportTypes,
  };
}

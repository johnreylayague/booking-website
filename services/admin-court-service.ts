import 'server-only';
import type { CourtDTO, PaginatedResult, PaginationParams } from '@/data/dto-types';
import type { VenueOption } from '@/data/venue-dto';
import type { SportTypeOption } from '@/data/sport-type-dto';
import { QueryError } from '@/lib/errors';
import { getCourts } from '@/data/court-dto';
import { getVenues } from '@/data/venue-dto';
import { getSportTypes } from '@/data/sport-type-dto';

export interface AdminCourtsPageData {
  courts: CourtDTO[];
  total: number;
  totalPages: number;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export async function getAdminCourtsPageData(params: PaginationParams): Promise<AdminCourtsPageData> {
  let courtsResult: PaginatedResult<CourtDTO>;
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

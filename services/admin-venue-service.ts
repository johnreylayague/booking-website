import 'server-only';
import type { PaginatedResult } from '@/lib/types';
import type { Venue } from '@/lib/queries/venue';
import { QueryError } from '@/lib/errors';
import { getVenuesPaginated } from '@/lib/queries/venue';

export interface AdminVenuePageData {
  venues: Venue[];
  total: number;
  totalPages: number;
}

export async function getAdminVenuePageData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<AdminVenuePageData> {
  let result: PaginatedResult<Venue>;

  try {
    result = await getVenuesPaginated(params);
  } catch (error) {
    throw new QueryError(
      `getAdminVenuePageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return {
    venues: result.items,
    total: result.total,
    totalPages: result.totalPages,
  };
}

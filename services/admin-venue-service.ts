import 'server-only';
import type { Venue } from '@/data/venue-dto';
import { getVenuesPaginated } from '@/data/venue-dto';
import { ActionResult } from '@/lib/utils/action-result';

export interface AdminVenuePageData {
  venues: Venue[];
  total: number;
  totalPages: number;
}

export type GetAdminVenuePageDataResult =
  | { type: typeof ActionResult.SUCCESS; data: AdminVenuePageData; message: string }
  | { type: typeof ActionResult.UNEXPECTED; message: string };

export async function getAdminVenuePageData(params: {
  page: number;
  pageSize: number;
  search?: string;
}): Promise<GetAdminVenuePageDataResult> {
  try {
    const result = await getVenuesPaginated(params);
    return {
      type: ActionResult.SUCCESS,
      data: {
        venues: result.items,
        total: result.total,
        totalPages: result.totalPages,
      },
      message: 'Venues loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      message: `getAdminVenuePageData failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

import 'server-only';
import type { Court } from '@/lib/types';
import { QueryError } from '@/lib/errors';
import { getCourtById } from '@/lib/queries/court';

type CourtWithDbId = Court & { courtDbId: number };

/**
 * Fetch a single court by UUID for the public court detail page.
 * Wraps query errors in a typed QueryError so the page-level error
 * boundary can handle them uniformly.
 */
export async function getCourtDetailData(uuid: string): Promise<CourtWithDbId> {
  try {
    const court = await getCourtById(uuid);
    if (!court) {
      throw new QueryError(`Court not found: ${uuid}`);
    }
    return court;
  } catch (error) {
    if (error instanceof QueryError) {
      throw error;
    }
    throw new QueryError(
      `getCourtDetailData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

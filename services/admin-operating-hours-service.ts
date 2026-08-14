import 'server-only';
import { prisma } from '@/lib/prisma';
import { QueryError } from '@/lib/errors';
import { ensureOperatingHoursInvariant } from '@/data/operating-hours-invariant';
import { getOperatingHoursGroupedByCourt } from '@/lib/queries/operating-hours';
import type { OperatingHoursByCourtDTO } from '@/lib/queries/operating-hours';

export interface AdminOperatingHoursPageData {
  grouped: OperatingHoursByCourtDTO[];
  filtered: OperatingHoursByCourtDTO[];
}

export async function getAdminOperatingHoursPageData(search: string): Promise<AdminOperatingHoursPageData> {
  // Ensure invariant rows exist before querying
  await ensureOperatingHoursInvariant(prisma);

  let grouped: OperatingHoursByCourtDTO[];
  try {
    grouped = await getOperatingHoursGroupedByCourt();
  } catch (error) {
    throw new QueryError(
      `getAdminOperatingHoursPageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const filtered = search
    ? grouped.filter((c) => c.courtName.toLowerCase().includes(search))
    : grouped;

  return { grouped, filtered };
}

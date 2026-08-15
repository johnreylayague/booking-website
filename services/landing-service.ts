import 'server-only';
import type { ComponentType } from 'react';
import type { Court } from '@/lib/types';
import { QueryError } from '@/lib/errors';
import { getLandingStatsDTO, getLandingCourtsDTO } from '@/data/landing-dto';
import { LANDING_STAT_ITEMS } from '@/constants/landing-stats';
import { getStatIcon } from '@/constants/stat-icons';

export interface LandingStatTile {
  label: string;
  value: string | number;
  Icon: ComponentType<{ className?: string }>;
}

export interface LandingPageData {
  stats: LandingStatTile[];
  courts: Court[];
}

export async function getLandingPageData(): Promise<LandingPageData> {
  // TEST ONLY — toggle to true to verify the error boundary
  // const LANDING_SERVICE_FORCE_ERROR = true;
  // if (LANDING_SERVICE_FORCE_ERROR) {
  //   throw new QueryError('FORCED: getLandingPageData test hook');
  // }

  // Call DTOs directly; let Prisma errors propagate to the page-level
  // error boundary. Wrap any non-Prisma error so it surfaces as a
  // typed QueryError with the caller's label (mirrors the booking
  // service pattern: services/booking-service.ts:43-498).
  let statsDto;
  let courtsDto;
  try {
    [statsDto, courtsDto] = await Promise.all([
      getLandingStatsDTO(),
      getLandingCourtsDTO({ page: 1, pageSize: 20 }),
    ]);
  } catch (error) {
    throw new QueryError(
      `getLandingPageData failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  const values = [
    statsDto.courtCount,
    statsDto.venueCount,
    statsDto.sportCount,
    statsDto.avgRating,
  ];

  const stats: LandingStatTile[] = LANDING_STAT_ITEMS.map((item, i) => ({
    label: item.label,
    value: values[i],
    Icon: getStatIcon(item.iconKey),
  }));

  return { stats, courts: courtsDto.items };
}

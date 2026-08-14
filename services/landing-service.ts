import 'server-only';
import type { ComponentType } from 'react';
import { withErrorHandling } from '@/lib/queries/errors';
import {
  getLandingStatsDTO,
  getLandingCourtsDTO,
} from '@/data/landing-dto';
import { LANDING_STAT_ITEMS } from '@/constants/landing-stats';
import { getStatIcon } from '@/constants/stat-icons';

export interface LandingStatTile {
  label: string;
  value: string | number;
  Icon: ComponentType<{ className?: string }>;
}

export interface LandingPageData {
  stats: LandingStatTile[];
  courts: Awaited<ReturnType<typeof getLandingCourtsDTO>>['items'];
}

export async function getLandingPageData(): Promise<LandingPageData> {
  const [statsDto, courtsDto] = await Promise.all([
    withErrorHandling(getLandingStatsDTO, 'getLandingStatsDTO'),
    withErrorHandling(
      () => getLandingCourtsDTO({ page: 1, pageSize: 20 }),
      'getLandingCourtsDTO'
    ),
  ]);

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

import 'server-only';
import type { ComponentType } from 'react';
import type { CourtDTO } from '@/data/court-dto';
import { getLandingStatsDTO, getLandingCourtsDTO } from '@/data/landing-dto';
import { LANDING_STAT_ITEMS } from '@/constants/landing-stats';
import { getStatIcon } from '@/constants/stat-icons';
import { ActionResult } from '@/lib/utils/action-result';
import type { SuccessResult, UnexpectedResult } from '@/lib/utils/action-result';

export interface LandingStatTile {
  label: string;
  value: string | number;
  Icon: ComponentType<{ className?: string }>;
}

export interface LandingPageData {
  stats: LandingStatTile[];
  courts: CourtDTO[];
}

export type GetLandingPageResult =
  | SuccessResult<LandingPageData>
  | UnexpectedResult;

export async function getLandingPageData(): Promise<GetLandingPageResult> {
  try {
    const [statsDto, courtsDto] = await Promise.all([
      getLandingStatsDTO(),
      getLandingCourtsDTO({ page: 1, pageSize: 20 }),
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

    return {
      type: ActionResult.SUCCESS,
      data: { stats, courts: courtsDto.items },
      message: 'Landing loaded.',
    };
  } catch (error) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message:
        error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
    };
  }
}

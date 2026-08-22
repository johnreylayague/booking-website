// landing — landing-page DTOs

import type { PaginatedResult } from './pagination';
import type { CourtDTO } from './court';

export interface LandingStatsDTO {
  courtCount: number;
  venueCount: number;
  sportCount: number;
  avgRating: string;
}

export type LandingCourtsPageDTO = PaginatedResult<CourtDTO>;

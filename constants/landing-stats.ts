import type { StatIconKey } from '@/constants/stat-icons';

/**
 * Order of the stat tiles on the public landing page. Runtime `value` is
 * supplied by app/(public)/page.tsx from lib/queries/stats.ts — this file
 * only owns the static parts (icon + label) so they stay aligned with
 * the icon registry.
 */
export const LANDING_STAT_ITEMS = [
  { iconKey: 'circle-dot', label: 'Courts' },
  { iconKey: 'map-pin', label: 'Venues' },
  { iconKey: 'trophy', label: 'Sports' },
  { iconKey: 'star', label: 'Avg Rating' },
] as const satisfies ReadonlyArray<{ iconKey: StatIconKey; label: string }>;

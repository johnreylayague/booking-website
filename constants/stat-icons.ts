import type { ComponentType } from 'react';
import { CircleDot, MapPin, Trophy, Star } from 'lucide-react';

/**
 * Icon key → lucide-react component. Used by the public landing-page stat
 * tiles (constants/landing-stats.ts). Same shape as lib/icons/page-icons.ts
 * — separate registry because these are stat tiles, not sidebar entries.
 *
 * Adding a new stat tile icon = one entry here, no other change.
 */
export const STAT_ICONS = {
  'circle-dot': CircleDot,
  'map-pin': MapPin,
  trophy: Trophy,
  star: Star,
} as const satisfies Record<string, ComponentType<{ className?: string }>>;

export type StatIconKey = keyof typeof STAT_ICONS;

const DEFAULT_STAT_ICON = CircleDot;

/**
 * Resolve a stat icon key to a lucide-react component. Unknown / null keys
 * fall back to CircleDot so a typo in constants/landing-stats.ts still
 * renders something instead of crashing the page.
 */
export function getStatIcon(
  key: string | null | undefined
): ComponentType<{ className?: string }> {
  if (key && key in STAT_ICONS) {
    return STAT_ICONS[key as StatIconKey];
  }
  return DEFAULT_STAT_ICON;
}

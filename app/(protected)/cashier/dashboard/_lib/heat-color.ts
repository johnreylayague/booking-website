/** Utilization reads as a temperature. 4-stop thermal scale applied to
 *  the percentage figure + bar fill — chrome around them stays neutral. */
export function heatColor(pct: number): string {
  if (pct >= 75) return 'var(--oxblood)';
  if (pct >= 50) return 'var(--chalk-amber)';
  if (pct >= 25) return 'var(--court-grass)';
  return 'var(--scoreboard-blue)';
}

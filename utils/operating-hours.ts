/**
 * Render a sorted hour list as a "HH:00 – HH:00" label list joined by ", ".
 * Empty input renders "Closed all day". Used by admin operating-hours UI
 * to display per-day hour ranges from a flat slot list.
 */
export function formatSlotLabel(hours: number[]): string {
  if (hours.length === 0) return 'Closed all day';
  const sorted = [...hours].sort((a, b) => a - b);
  const pad = (n: number) => String(n).padStart(2, '0');
  const runs: string[] = [];
  let runStart = sorted[0];
  let runEnd = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === runEnd + 1) {
      runEnd = sorted[i];
    } else {
      runs.push(`${pad(runStart)}:00 – ${pad(runEnd + 1)}:00`);
      runStart = sorted[i];
      runEnd = sorted[i];
    }
  }
  runs.push(`${pad(runStart)}:00 – ${pad(runEnd + 1)}:00`);
  return runs.join(', ');
}

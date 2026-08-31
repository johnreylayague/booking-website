export function toggleHour(
  hour: number,
  current: number[],
  blockedHours: Set<number>
): number[] {
  // Deselect
  if (current.includes(hour)) {
    return current.filter((h) => h !== hour).sort((a, b) => a - b);
  }
  // Empty → start
  if (current.length === 0) return [hour];

  const min = Math.min(...current);
  const max = Math.max(...current);

  // Adjacent extension downward — skip-blocked rule
  if (hour === min - 1) {
    for (let h = hour + 1; h < min; h++) {
      if (blockedHours.has(h)) return [hour];
    }
    return [hour, ...current];
  }

  // Adjacent extension upward — skip-blocked rule
  if (hour === max + 1) {
    for (let h = max + 1; h < hour; h++) {
      if (blockedHours.has(h)) return [hour];
    }
    return [...current, hour];
  }

  // Non-adjacent → replace
  return [hour];
}

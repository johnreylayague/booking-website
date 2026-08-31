/**
 * True when any two consecutive values in a sorted-ascending number
 * array are not adjacent (difference > 1). Empty arrays and
 * single-element arrays return false.
 *
 * Used by the cashier POS to detect non-contiguous hour selections.
 */
export function hasGap(sortedNumbers: number[]): boolean {
  if (sortedNumbers.length < 2) return false;
  for (let i = 1; i < sortedNumbers.length; i++) {
    if (sortedNumbers[i] - sortedNumbers[i - 1] !== 1) return true;
  }
  return false;
}

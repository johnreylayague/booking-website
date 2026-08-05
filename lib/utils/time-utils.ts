/**
 * Calculates the end time given a start time.
 * Assumes a 1-hour booking duration.
 * @param startTime - Time string in "HH:MM" format (e.g., "09:00")
 * @returns End time string in "HH:00" format (e.g., "10:00")
 */
export function getEndTime(startTime: string): string {
  const hour = parseInt(startTime.split(':')[0]) + 1;
  return `${hour.toString().padStart(2, '0')}:00`;
}

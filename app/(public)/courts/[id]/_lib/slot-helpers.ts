import type { TimeSlot } from '@/services/booking-service';

export function getEndTimeFromSelection(sorted: TimeSlot[]): string {
  if (sorted.length === 0) return '';
  const [h] = sorted[sorted.length - 1].time.split(':').map(Number);
  return `${String(h + 1).padStart(2, '0')}:00`;
}

import {
  getCurrentPhtHour,
  getHourPhtFromTime,
} from '@/utils/operating-hours-pht';

export type CourtStatus =
  'available' | 'booked' | 'in-use' | 'closed' | 'outside-hours';

export function deriveStatus(args: {
  operatingHours: { availableHours: number[]; closed: boolean }[];
  existingBookings: { startTime: Date; endTime: Date }[];
  blockedSlots: { time: Date }[];
}): CourtStatus {
  const { operatingHours, existingBookings, blockedSlots } = args;
  const oh = operatingHours[0];
  if (!oh || oh.closed || oh.availableHours.length === 0) return 'closed';

  const nowHour = getCurrentPhtHour();
  const available = new Set(oh.availableHours);

  // Outside operating hours
  if (!available.has(nowHour)) return 'outside-hours';

  // In-use check: now is inside any booking range
  const isInUse = existingBookings.some((b) => {
    const s = getHourPhtFromTime(b.startTime);
    const e = getHourPhtFromTime(b.endTime);
    return nowHour >= s && nowHour < e;
  });
  if (isInUse) return 'in-use';

  // Count free hours
  const bookedHours = new Set<number>();
  existingBookings.forEach((b) => {
    for (
      let h = getHourPhtFromTime(b.startTime);
      h < getHourPhtFromTime(b.endTime);
      h++
    ) {
      bookedHours.add(h);
    }
  });
  const blockedHours = new Set<number>();
  blockedSlots.forEach((b) => blockedHours.add(getHourPhtFromTime(b.time)));
  let free = 0;
  for (const h of oh.availableHours) {
    if (!bookedHours.has(h) && !blockedHours.has(h)) free++;
  }
  if (free === 0) return 'booked';
  return 'available';
}

export const outsideHoursReason = (firstHour: number): string =>
  `Court opens at ${String(firstHour).padStart(2, '0')}:00.`;

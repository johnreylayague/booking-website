import { BookingStatus } from '@/prisma/generated/prisma/enums';

export type Tab = 'upcoming' | 'today';
export const VALID_TABS: Tab[] = ['upcoming', 'today'];

export type ChannelFilter = 'online' | 'walkin';
export const VALID_CHANNEL: ChannelFilter[] = ['online', 'walkin'];

export const VALID_STATUSES: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.NO_SHOW,
  BookingStatus.CANCELLED,
  BookingStatus.REFUNDED,
  BookingStatus.COMPLETED,
];

export function parseCsvInts(input: string | undefined): number[] {
  if (!input) return [];
  return input
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

export function parseStatuses(input: string | undefined): BookingStatus[] {
  if (!input) return [];
  return input
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s): s is BookingStatus =>
      VALID_STATUSES.includes(s as BookingStatus)
    );
}

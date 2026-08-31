import 'server-only';
import { isMatch } from 'date-fns';
import { BookingStatus } from '@/prisma/generated/prisma/enums';

export type ChannelFilter = 'online' | 'walkin';
const VALID_CHANNEL: ChannelFilter[] = ['online', 'walkin'];

const VALID_STATUSES: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.CHECKED_IN,
  BookingStatus.NO_SHOW,
  BookingStatus.CANCELLED,
  BookingStatus.REFUNDED,
  BookingStatus.COMPLETED,
];

export function isISODate(value: string): boolean {
  return isMatch(value, 'yyyy-MM-dd');
}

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

export function parseChannel(
  input: string | undefined
): ChannelFilter | undefined {
  return VALID_CHANNEL.includes(input as ChannelFilter)
    ? (input as ChannelFilter)
    : undefined;
}

export { VALID_STATUSES };

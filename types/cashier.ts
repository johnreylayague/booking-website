// cashier — channel filter, snapshot, and filter strip types

import type { BookingStatus } from '@/prisma/generated/prisma/enums';

export type ChannelFilter = 'online' | 'walkin';

export type CourtForClient = {
  uuid: string;
  name: string;
  venueName: string;
  sportName: string;
  pricePerHour: number;
  isActive: boolean;
  openTime: string;
  closeTime: string;
};

export type BlockedSlotForClient = {
  uuid: string;
  date: string;
  startTime: string;
  endTime: string;
  reason: string | null;
};

export type ExistingBookingForClient = {
  uuid: string;
  date: string;
  startTime: string;
  endTime: string;
  referenceNumber: string;
  status: BookingStatus;
};

export type CashierTodaySnapshot = {
  date: string;
  courts: CourtForClient[];
  blockedSlots: BlockedSlotForClient[];
  existingBookings: ExistingBookingForClient[];
};

export interface ActiveFilters {
  channel: ChannelFilter | 'all';
  status: string;
  courtIds: number[];
  search: string;
}

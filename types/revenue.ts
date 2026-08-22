// revenue — where-builder args + report row types

import type { Prisma } from '@/prisma/generated/prisma/client';
import type { ChannelFilter } from './cashier';

export interface BuildRevenueWhereArgs {
  from: Date;
  to: Date;
  channel?: ChannelFilter;
  statuses?: string[];
  courtIds?: number[];
}

export interface RevenueWhereInput {
  date: { gte: Date; lt: Date };
  status: { in: string[] };
  courtId?: { in: number[] };
  channel?: 'online' | 'walkin';
}

export interface RevenueSummary {
  total: number;
  online: number;
  walkin: number;
  count: number;
}

export interface OnlineVsWalkinRow {
  channel: 'online' | 'walkin';
  count: number;
}

export interface PaymentMethodRow {
  paymentMethod: string | null;
  count: number;
}

export interface CourtUtilizationRow {
  courtId: number;
  courtName: string;
  count: number;
}

export interface DailySalesRow {
  date: string;
  total: number;
  count: number;
}

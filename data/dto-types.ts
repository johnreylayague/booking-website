/**
 * Shared DTO interfaces used across multiple data layers and app pages.
 * Centralized here to avoid cross-module import cycles and to serve as
 * the canonical location for cross-cutting DTO shapes (§6/§15).
 */

import type { BookingStatus } from '@/prisma/generated/prisma/enums';

/**
 * Facet counts for the cashier bookings filter strip.
 * Channel and status breakdowns are computed without user-selected filters
 * so numbers stay stable as filters are toggled.
 */
export interface CashierFilterFacets {
  channel: { online: number; walkin: number };
  status: Record<BookingStatus, number>;
  courts: { courtId: number; courtName: string; count: number }[];
}

/**
 * Aggregate totals across all bookings matching a filter range.
 * Decimals → numbers so the client doesn't need Prisma's Decimal type.
 */
export interface RevenueTotals {
  subtotal: number;
  convenienceFee: number;
  total: number;
  count: number;
}

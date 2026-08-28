import 'server-only';
import {
  parseChannel,
  parseCsvInts,
  parseStatuses,
  type ChannelFilter,
} from '@/app/(protected)/cashier/bookings/_lib/cashier-filters';

/**
 * Parses the URL query params the revenue page and its Excel export route
 * share. Lives here (not in `actions/revenue-actions.ts`) because that
 * file is `'use server'`, which forbids non-async exports — and these
 * helpers are synchronous. Keeping them in `lib/` lets the page server
 * component and the route handler import from one place.
 */
export function parseCashierFilterParams(
  sp: Record<string, string | undefined>
): {
  channel: ChannelFilter | undefined;
  statuses: ReturnType<typeof parseStatuses>;
  courtIds: number[];
} {
  const channel = parseChannel(sp.channel);
  const statuses = parseStatuses(sp.status);
  const courtIds = parseCsvInts(sp.court);
  return { channel, statuses, courtIds };
}

export type { ChannelFilter };

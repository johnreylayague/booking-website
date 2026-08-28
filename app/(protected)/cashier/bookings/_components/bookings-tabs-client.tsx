'use client';

import { useState, useTransition } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { TZDate } from '@date-fns/tz';
import { TIME_ZONE } from '@/constants/timezone';
import { formatPeso } from '@/utils/date-format';
import { RefreshCwIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierBookingRowDTO } from '@/types/booking';
import type { CashierFilterFacets } from '@/types/cashier';
import { CheckInButton } from './check-in-button';
import { NoShowButton } from './no-show-button';
import { TimeLeftCell } from './time-left-cell';
import { PaymentStatusCell } from './payment-status-cell';
import { BookingsPaginationClient } from './bookings-pagination-client';
import { FilterStrip, type ActiveFilters } from './filter-strip';
import { UpcomingDateRange } from './upcoming-date-range';
import { OutOfRangeBanner } from './out-of-range-banner';

type Tab = 'upcoming' | 'today';

const TAB_LABELS: Record<Tab, string> = {
  upcoming: 'Upcoming',
  today: "Today's",
};

const TAB_KEYS: Tab[] = Object.keys(TAB_LABELS) as Tab[];

function StatusBadge({ status }: { status: BookingStatus }) {
  switch (status) {
    case BookingStatus.CONFIRMED:
      return <Badge variant="default">Confirmed</Badge>;
    case BookingStatus.CHECKED_IN:
      return <Badge variant="default">Checked In</Badge>;
    case BookingStatus.NO_SHOW:
      return <Badge variant="destructive">No Show</Badge>;
    case BookingStatus.CANCELLED:
      return <Badge variant="secondary">Cancelled</Badge>;
    case BookingStatus.REFUNDED:
      return <Badge variant="secondary">Refunded</Badge>;
    case BookingStatus.COMPLETED:
      return <Badge variant="secondary">Completed</Badge>;
  }
}

// Solid filled badge matching the PaymentStatusCell vocabulary — bright
// fill, light text, semantic colors. Online → scoreboard-blue (digital
// register). Walk-in → oxblood (bold, in-person, high-contrast).
function ChannelBadge({
  channel,
}: {
  channel: CashierBookingRowDTO['channel'];
}) {
  const isOnline = channel === 'online';
  return (
    <Badge
      variant="default"
      className={
        isOnline
          ? 'bg-scoreboard-blue text-bone hover:bg-scoreboard-blue/90'
          : 'bg-oxblood text-bone hover:bg-oxblood/90'
      }
    >
      {isOnline ? 'Online' : 'Walk-in'}
    </Badge>
  );
}

function BookingRow({ b }: { b: CashierBookingRowDTO }) {
  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{b.referenceNumber}</TableCell>
      <TableCell>{format(new TZDate(b.date, TIME_ZONE), 'MMM d')}</TableCell>
      <TableCell>
        {b.startTime} – {b.endTime}
      </TableCell>
      <TableCell>{b.customerName}</TableCell>
      <TableCell className="text-xs">{b.customerPhone ?? '—'}</TableCell>
      <TableCell>
        <ChannelBadge channel={b.channel} />
      </TableCell>
      <TableCell>
        {b.courtName}
        <div className="text-xs text-muted-foreground">{b.courtVenue}</div>
      </TableCell>
      <TableCell>{b.duration}h</TableCell>
      <TableCell>₱{formatPeso(b.total)}</TableCell>
      <TableCell>
        <PaymentStatusCell status={b.status} paymentMethod={b.paymentMethod} />
      </TableCell>
      <TableCell>
        <StatusBadge status={b.status} />
      </TableCell>
      <TableCell>
        <TimeLeftCell startAt={b.startAt} endAt={b.endAt} status={b.status} />
      </TableCell>
      <TableCell className="text-right">
        {b.status === BookingStatus.CONFIRMED && (
          <>
            <CheckInButton
              referenceNumber={b.referenceNumber}
              startAt={b.startAt}
              endAt={b.endAt}
            />
            <NoShowButton
              referenceNumber={b.referenceNumber}
              className="ml-2"
            />
          </>
        )}
      </TableCell>
    </TableRow>
  );
}

interface BookingsTabsClientProps {
  defaultTab: Tab;
  // Booking date range — applies only when `defaultTab === 'upcoming'`.
  // Today's tab ignores these and always reads `today`. Always supplied,
  // even when the active tab is Today, so the picker doesn't have to
  // re-mount mid-navigation.
  from: string;
  to: string;
  rows: CashierBookingRowDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  activeFilters: ActiveFilters;
  facets: CashierFilterFacets;
  // CONFIRMED bookings on/after today that fall outside [from, to]. Only
  // populated for the Upcoming tab; the Today tab always passes 0.
  outOfRangeCount: number;
}

export function BookingsTabsClient({
  defaultTab,
  from,
  to,
  rows,
  page,
  pageSize,
  total,
  totalPages,
  activeFilters,
  facets,
  outOfRangeCount,
}: BookingsTabsClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<Tab>(defaultTab);
  const [isRefreshing, setIsRefreshing] = useState(false);

  function handleRefresh() {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
      setTimeout(() => setIsRefreshing(false), 500);
    });
  }

  function switchTab(tab: Tab) {
    setActiveTab(tab);
    startTransition(() => {
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', tab);
      // Drop the page number — page 3 of one tab is meaningless on another.
      // pageSize is deliberately kept: rows-per-page is a display preference
      // the user chose, and it should survive a tab switch.
      params.delete('page');
      // Drop from/to on every tab change. The Upcoming tab always reads
      // either the URL values or server-computed defaults, so leaving stale
      // from/to on a switch makes the picker show the wrong range after the
      // cashier returns. Both tabs go through defaults until the cashier
      // explicitly picks a new range on Upcoming.
      params.delete('from');
      params.delete('to');
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  const handleTabChange = (v: string) => switchTab(v as Tab);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bookings</h1>
        <p className="text-muted-foreground">
          Monitor arrivals and on-site status
        </p>
      </div>

      {/* Row 1: tab switcher (left) + refresh (right). */}
      <div className="flex items-center justify-between gap-4">
        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList>
            {TAB_KEYS.map((tab) => {
              return (
                <TabsTrigger key={tab} value={tab}>
                  {TAB_LABELS[tab]}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                aria-label="Refresh bookings data"
              >
                <RefreshCwIcon
                  className={`size-3.5 mr-1 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                {isRefreshing ? 'Refreshing…' : 'Refresh'}
              </Button>
            }
          />
          <TooltipContent>
            <p>Reload data and auto-mark expired bookings</p>
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Row 2: scope control for the Upcoming tab. Hidden on Today's tab
          since the range is implicit. */}
      {activeTab === 'upcoming' && (
        <>
          <UpcomingDateRange from={from} to={to} />
          <OutOfRangeBanner count={outOfRangeCount} />
        </>
      )}

      <FilterStrip active={activeFilters} facets={facets} />

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ref</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Court</TableHead>
              <TableHead>Hr</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Time Remaining</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={13}
                  className="text-center py-8 text-muted-foreground"
                >
                  No bookings found.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((b) => {
                return <BookingRow key={b.uuid} b={b} />;
              })
            )}
          </TableBody>
        </Table>
      </div>

      <BookingsPaginationClient
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        total={total}
      />
    </div>
  );
}

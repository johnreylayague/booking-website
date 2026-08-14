'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { format, parseISO } from 'date-fns';
import { DownloadIcon, PrinterIcon, RefreshCwIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
  TableFooter,
} from '@/components/ui/table';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import type { CashierBookingRowDTO } from '@/lib/dto/booking';
import type { CashierFilterFacets } from '@/data/booking-dto';
import { BookingsPaginationClient } from '../../bookings/_components/bookings-pagination-client';
import { FilterStrip, type ActiveFilters } from '../../bookings/_components/filter-strip';
import { PaymentStatusCell } from '../../bookings/_components/payment-status-cell';
import { ReportsDateRange } from '../../dashboard/_components/reports-date-range';
import { RevenuePrintTemplate } from './revenue-print-template';
import { formatPeso } from '@/lib/utils/date-format';
import { cn } from '@/lib/utils';
import type { RevenueTotals } from '@/actions/revenue-actions';
import '../revenue-print.css';

interface RevenueClientProps {
  from: string;
  to: string;
  rows: CashierBookingRowDTO[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  activeFilters: ActiveFilters;
  facets: CashierFilterFacets;
  rangeTotals: RevenueTotals;
}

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

// Same channel-badge vocabulary as BookingsTabsClient (cashier/bookings/
// _components/bookings-tabs-client.tsx:61-75) — the two pages render
// channel the same way, so the cashiers' eyes don't have to relearn.
function ChannelBadge({ channel }: { channel: CashierBookingRowDTO['channel'] }) {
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

function RevenueRow({ b }: { b: CashierBookingRowDTO }) {
  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{b.referenceNumber}</TableCell>
      <TableCell>{format(new Date(b.date), 'MMM d')}</TableCell>
      <TableCell>
        {b.startTime} – {b.endTime}
      </TableCell>
      <TableCell>{b.customerName}</TableCell>
      <TableCell>
        <ChannelBadge channel={b.channel} />
      </TableCell>
      <TableCell>
        {b.courtName}
        <div className="text-xs text-muted-foreground">{b.courtVenue}</div>
      </TableCell>
      <TableCell>{b.duration}h</TableCell>
      <TableCell>₱{formatPeso(b.subtotal)}</TableCell>
      <TableCell>₱{formatPeso(b.convenienceFee)}</TableCell>
      <TableCell className="font-semibold">₱{formatPeso(b.total)}</TableCell>
      <TableCell>
        <PaymentStatusCell status={b.status} paymentMethod={b.paymentMethod} />
      </TableCell>
      <TableCell>
        <StatusBadge status={b.status} />
      </TableCell>
    </TableRow>
  );
}

// Top-of-page summary tile. Mirrors the scoreboard-hero vocabulary from
// `app/(protected)/cashier/dashboard/_components/reports-content.tsx:51-96`
// so the two revenue-adjacent pages look like one product.
function CollectedHero({
  from,
  to,
  total,
  count,
}: {
  from: string;
  to: string;
  total: number;
  count: number;
}) {
  const fmt = (d: string) => format(parseISO(d), 'MMM d');
  const sameYear = parseISO(from).getFullYear() === parseISO(to).getFullYear();
  const lastLabel = format(parseISO(to), sameYear ? 'MMM d' : 'MMM d, yyyy');
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-6 py-5">
        <div className="space-y-1.5">
          <span className="font-syne text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Period
          </span>
          <span className="block text-2xl font-bold tracking-tight text-foreground">
            {fmt(from)}
            <span className="mx-2 text-muted-foreground">→</span>
            {lastLabel}
          </span>
          <p className="font-syne text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            {count} booking{count === 1 ? '' : 's'} in range
          </p>
        </div>
        <div className="space-y-1.5 text-right">
          <span className="font-syne text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Collected
          </span>
          <span
            className="block text-4xl font-bold leading-none"
            style={{ color: 'var(--chalk-amber)' }}
          >
            ₱{formatPeso(total)}
          </span>
          <p className="font-syne text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            total revenue
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// "<a download>" link styled to match the Refresh button. Pure HTML —
// no fetch round-trip, the route streams the .xlsx directly. The Button
// wrapper here is base-ui (not Radix), which doesn't support `asChild`,
// so the link gets `buttonVariants()` applied directly to keep the
// visual contract.
function ExportButton({ from, to }: { from: string; to: string }) {
  const href = `/cashier/revenue/export?from=${from}&to=${to}`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            href={href}
            download
            aria-label="Export revenue to Excel"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <DownloadIcon className="size-3.5 mr-1" />
            Export Excel
          </a>
        }
      />
      <TooltipContent>
        <p>Download all matching rows as .xlsx</p>
      </TooltipContent>
    </Tooltip>
  );
}

// Triggers the browser print dialog against the paper-style template
// rendered at the bottom of this component. The body class flip is the
// gate that `revenue-print.css` uses to swap screen chrome for the paper
// report — without the class, `window.print()` would print the page UI
// instead. `afterprint` cleans up the class so the page returns to its
// normal state whether the user prints or cancels.
function PrintButton() {
  const handleClick = () => {
    document.body.classList.add('revenue-printing');
    window.print();
  };
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            onClick={handleClick}
            aria-label="Print revenue report"
          >
            <PrinterIcon className="size-3.5 mr-1" />
            Print
          </Button>
        }
      />
      <TooltipContent>
        <p>Open browser print dialog with paper-style report</p>
      </TooltipContent>
    </Tooltip>
  );
}

export function RevenueClient({
  from,
  to,
  rows,
  page,
  pageSize,
  total,
  totalPages,
  activeFilters,
  facets,
  rangeTotals,
}: RevenueClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();

  const [isRefreshing, setIsRefreshing] = useState(false);

  // Page-local totals — sums the rows the user can actually see right
  // now, distinct from the hero's range-wide sums. Recomputed each
  // render via useMemo because rows can change without page changing
  // (filter strip writes ?status= etc.).
  const pageTotals = useMemo(() => {
    return rows.reduce(
      (acc, row) => {
        acc.subtotal += row.subtotal;
        acc.convenienceFee += row.convenienceFee;
        acc.total += row.total;
        return acc;
      },
      { subtotal: 0, convenienceFee: 0, total: 0 }
    );
  }, [rows]);

  function handleRefresh() {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
      setTimeout(() => setIsRefreshing(false), 500);
    });
  }

  // Print cleanup — fires whether the user prints or cancels the dialog,
  // so the body class never lingers and silently breaks the next visit to
  // the page. Bound on the client only; the initial server render does
  // not register the listener.
  useEffect(() => {
    function onAfterPrint() {
      document.body.classList.remove('revenue-printing');
    }
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  return (
    <>
      <div className="space-y-6 no-print">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Revenue</h1>
            <p className="text-muted-foreground">
              Itemized revenue across all bookings
            </p>
          </div>

          <div className="flex items-center gap-2">
            <PrintButton />

            <ExportButton from={from} to={to} />

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    aria-label="Refresh revenue data"
                  >
                    <RefreshCwIcon
                      className={`size-3.5 mr-1 ${isRefreshing ? 'animate-spin' : ''}`}
                    />
                    {isRefreshing ? 'Refreshing…' : 'Refresh'}
                  </Button>
                }
              />
              <TooltipContent>
                <p>Reload rows and facets</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        <CollectedHero
          from={from}
          to={to}
          total={rangeTotals.total}
          count={rangeTotals.count}
        />

        <ReportsDateRange from={from} to={to} />

        <FilterStrip active={activeFilters} facets={facets} />

        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ref</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Court</TableHead>
                <TableHead>Hr</TableHead>
                <TableHead>Subtotal</TableHead>
                <TableHead>Fee</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={12}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No bookings found in this range.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((b) => <RevenueRow key={b.id} b={b} />)
              )}
            </TableBody>
            <TableFooter>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableCell
                  colSpan={7}
                  className="text-right text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  Page total ({rows.length} row{rows.length === 1 ? '' : 's'})
                </TableCell>
                <TableCell className="font-mono tabular-nums">
                  ₱{formatPeso(pageTotals.subtotal)}
                </TableCell>
                <TableCell className="font-mono tabular-nums">
                  ₱{formatPeso(pageTotals.convenienceFee)}
                </TableCell>
                <TableCell className="font-mono tabular-nums font-semibold">
                  ₱{formatPeso(pageTotals.total)}
                </TableCell>
                <TableCell colSpan={2} />
              </TableRow>
              <TableRow className="bg-foreground/5 hover:bg-foreground/5">
                <TableCell
                  colSpan={7}
                  className="text-right text-xs font-semibold uppercase tracking-wider text-foreground"
                >
                  Range total ({rangeTotals.count} row
                  {rangeTotals.count === 1 ? '' : 's'})
                </TableCell>
                <TableCell className="font-mono tabular-nums font-semibold">
                  ₱{formatPeso(rangeTotals.subtotal)}
                </TableCell>
                <TableCell className="font-mono tabular-nums font-semibold">
                  ₱{formatPeso(rangeTotals.convenienceFee)}
                </TableCell>
                <TableCell className="font-mono tabular-nums font-bold">
                  ₱{formatPeso(rangeTotals.total)}
                </TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
        </div>

        <BookingsPaginationClient
          page={page}
          pageSize={pageSize}
          totalPages={totalPages}
          total={total}
        />
      </div>

      {/* Paper-style print template. Hidden on screen via CSS, swapped in
          when the body has the `revenue-printing` class (toggled by
          PrintButton around `window.print()`). `generatedAt` is captured
          once per render so a refresh-then-print within the same payload
          yields a consistent timestamp on paper. */}
      <RevenuePrintTemplate
        from={from}
        to={to}
        rows={rows}
        rangeTotals={rangeTotals}
        generatedAt={new Date()}
      />
    </>
  );
}

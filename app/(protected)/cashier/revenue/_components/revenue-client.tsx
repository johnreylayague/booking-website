'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCwIcon } from 'lucide-react';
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
  TableFooter,
} from '@/components/ui/table';
import type { CashierBookingRowDTO } from '@/types/booking';
import type { CashierFilterFacets } from '@/types/cashier';
import { BookingsPaginationClient } from '../../bookings/_components/bookings-pagination-client';
import {
  FilterStrip,
  type ActiveFilters,
} from '../../bookings/_components/filter-strip';
import { ReportsDateRange } from '../../dashboard/_components/reports-date-range';
import { formatPeso } from '@/utils/date-format';
import type { RevenueTotals } from '@/types/cashier';
import { CollectedHero } from './collected-hero';
import { ExportButton } from './revenue-export-button';
import { RevenueRow } from './revenue-row';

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
  const [, startTransition] = useTransition();

  const [isRefreshing, setIsRefreshing] = useState(false);

  // Page-local totals — sums the rows the user can actually see right
  // now, distinct from the hero's range-wide sums.
  const pageTotals = rows.reduce(
    (acc, row) => {
      acc.subtotal += row.subtotal;
      acc.convenienceFee += row.convenienceFee;
      acc.total += row.total;
      return acc;
    },
    { subtotal: 0, convenienceFee: 0, total: 0 }
  );

  function handleRefresh() {
    setIsRefreshing(true);
    startTransition(() => {
      router.refresh();
      setTimeout(() => setIsRefreshing(false), 500);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Revenue</h1>
          <p className="text-muted-foreground">
            Itemized revenue across all bookings
          </p>
        </div>

        <div className="flex items-center gap-2">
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
              rows.map((b) => {
                return <RevenueRow key={b.uuid} b={b} />;
              })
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
  );
}
